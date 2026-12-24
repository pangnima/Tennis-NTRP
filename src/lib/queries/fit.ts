import 'server-only'

import { todayIsoKst } from '@/lib/format'
import { buildFitProfile, EMPTY_FIT_PROFILE, fitWindowStart, isFitCandidate, matchFit, type FitProfile, type MatchFit } from '@/lib/matches/fit'
import { derivePublicNtrp } from '@/lib/personal-matches/ntrp'
import type { MatchListItem } from '@/lib/queries/matches'
import { fetchViewerProfile } from '@/lib/queries/users'
import { createClient } from '@/lib/supabase/server'

/** 내 NTRP — 경기로 움직이는 값(캐시 `personal_ntrp`)이 먼저, 없으면 가입 값. 둘 다 없으면 null */
export function fitNtrp(me: { ntrp: number | null; personal_ntrp: number | null } | null): number | null {
    const moved = Number(me?.personal_ntrp ?? 0)
    const declared = Number(me?.ntrp ?? 0)
    return moved > 0 ? moved : declared > 0 ? declared : null
}

/**
 * 내 맞춤 프로필(매칭 리스트) — 최근 90일의 **스코어가 들어간 내 게임**만 읽는다(일정 · 코트 세 칸뿐, 전 게임 RPC를 부르지 않는다).
 * 홈은 이미 받은 전적으로 같은 프로필을 만든다(`buildFitProfile`) — 이 조회를 한 번 더 하지 않는다.
 * 내 프로필 한 행은 셸과 같은 함수(요청당 한 번)라 왕복이 늘지 않는다. 최근 90일에 친 게임이 없으면 null.
 */
export async function fetchFitProfile(viewerId: string): Promise<FitProfile | null> {
    const supabase = await createClient()
    const today = todayIsoKst()
    const [me, { data }] = await Promise.all([
        fetchViewerProfile(viewerId),
        supabase
            .from('games')
            .select('played_at, played_time, court_name, sets, players:game_players!inner(user_id)')
            .eq('players.user_id', viewerId)
            .gte('played_at', fitWindowStart(today))
            // 많이 치는 회원은 90일에 200게임을 넘는다 — 정렬 없이 200개로 자르면 임의의 게임으로 프로필이 만들어져 홈과 칩이 갈렸다(12-24)
            .order('played_at', { ascending: false })
            .limit(1000),
    ])
    const games = (data ?? [])
        .filter((g) => Array.isArray(g.sets) && g.sets.length > 0)
        .map((g) => ({ playedAt: g.played_at, playedTime: g.played_time ?? undefined, courtName: g.court_name ?? undefined }))
    return buildFitProfile(games, fitNtrp(me), today)
}

/**
 * 매칭마다 참가 회원의 **공개 NTRP 숫자만**(이름은 읽지 않는다) — 통계 비공개 회원은 가입 값만 쓴다(`derivePublicNtrp`).
 * 비공개 매칭 · 볼 수 없는 매칭은 RLS가 행을 주지 않아 빈 배열이 된다.
 */
export async function fetchFitMemberNtrps(matchIds: string[]): Promise<Map<string, number[]>> {
    const byMatch = new Map<string, number[]>()
    if (matchIds.length === 0) return byMatch
    const supabase = await createClient()
    const { data } = await supabase
        .from('match_members')
        .select('match_id, users(ntrp, personal_ntrp, stats_hidden, deleted_at)')
        .in('match_id', matchIds)
    for (const row of data ?? []) {
        const u = row.users
        if (!u || u.deleted_at) continue
        const ntrp = derivePublicNtrp({
            ntrp: Number(u.ntrp ?? 0), personalNtrp: u.personal_ntrp != null ? Number(u.personal_ntrp) : undefined, statsHidden: u.stats_hidden ?? false,
        })
        if (ntrp != null) byMatch.set(row.match_id, [...(byMatch.get(row.match_id) ?? []), ntrp])
    }
    return byMatch
}

/** 내 친구가 참가한 매칭의 id — 후보(공개 매칭)의 명단에서 친구만 찾는다. 이름은 읽지 않는다 */
async function fetchFriendJoinedIds(matchIds: string[], friendIds: ReadonlySet<string>): Promise<Set<string>> {
    if (matchIds.length === 0 || friendIds.size === 0) return new Set()
    const supabase = await createClient()
    const { data } = await supabase.from('match_members').select('match_id').in('match_id', matchIds).in('user_id', [...friendIds])
    return new Set((data ?? []).map((row) => row.match_id))
}

/** 내 사이 — 친구의 id(0144) · 내 클럽의 id(0152). 둘 다 그것만으로 칩이 서는 신호다 */
export type FitTies = { friendIds: ReadonlySet<string>; clubIds: ReadonlySet<string> }
const NO_TIES: FitTies = { friendIds: new Set(), clubIds: new Set() }
/** 맞출 재료가 있나 — [적합순] 토글을 그릴지 */
export const hasFitTies = (ties: FitTies) => ties.friendIds.size > 0 || ties.clubIds.size > 0

/**
 * 목록의 매칭 → 맞음 판정(매칭 id → `{ score, reasons, friend }`). **내가 새로 들어갈 수 있는 공개 매칭**(`isFitCandidate`)만 담는다.
 * 계산은 서버에서 끝낸다 — 브라우저로 가는 것은 점수와 까닭뿐이고 남의 NTRP 숫자는 가지 않는다.
 * **친구가 열었거나 참가한 매칭**(0144) · **내 클럽의 매칭**(0152)은 프로필이 없어도(최근에 친 게임이 없어도) 판정한다 — 그때는 참가자 NTRP를 읽지 않는다.
 * 프로필도 친구도 클럽도 없으면 빈 표(조회도 하지 않는다).
 */
export async function fetchMatchFits(
    profile: FitProfile | null, matches: MatchListItem[], ties: FitTies = NO_TIES, now: Date = new Date(),
): Promise<Map<string, MatchFit>> {
    const { friendIds, clubIds } = ties
    const inMyClub = (m: MatchListItem) => !!m.clubId && clubIds.has(m.clubId)
    const open = profile || friendIds.size > 0 || clubIds.size > 0 ? matches.filter((m) => isFitCandidate(m, now)) : []
    if (open.length === 0) return new Map()
    const openIds = open.map((m) => m.id)
    const [ntrps, joined] = await Promise.all([
        profile ? fetchFitMemberNtrps(openIds) : new Map<string, number[]>(),
        fetchFriendJoinedIds(openIds, friendIds),
    ])
    // 프로필이 없으면 친구 신호가 있는 매칭만 담는다(세 신호를 만들 재료가 없다)
    const candidates = profile ? open : open.filter((m) => friendIds.has(m.hostId) || joined.has(m.id) || inMyClub(m))
    return new Map(candidates.map((m) => [
        m.id,
        matchFit({
            memberNtrps: ntrps.get(m.id) ?? [], playedAt: m.playedAt, playedTime: m.playedTime, courtName: m.courtName,
            hostIsFriend: friendIds.has(m.hostId), friendJoined: joined.has(m.id), clubMatch: inMyClub(m),
        }, profile ?? EMPTY_FIT_PROFILE),
    ]))
}
