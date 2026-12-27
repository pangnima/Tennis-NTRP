import 'server-only'

import { cache } from 'react'

import { todayIsoKst } from '@/lib/format'
import { memberLabel } from '@/lib/profile/mask-name'
import { gameMemberIds, labelGamePlayers } from '@/lib/games/labels'
import { mapGameRow, mapMatchRow } from '@/lib/games/map'
import { pickLiveMatch } from '@/lib/games/live'
import { MATCH_BASE_COLUMNS, MATCH_NOTES_BATCH } from '@/lib/matches/columns'
import type { OpponentCandidate } from '@/lib/queries/users'
import { toDominantHand } from '@/lib/queries/users'
import { fetchMemberLabels } from '@/lib/queries/member-labels'
import { createClient } from '@/lib/supabase/server'
import type { Game, TennisMatch } from '@/types'

export type MatchMember = OpponentCandidate & { role: 'host' | 'player'; deleted: boolean }
/** 참가 신청자 — 호스트가 승인을 고를 때 보는 값(참가자 행과 같은 모양) */
export type MatchApplicant = OpponentCandidate & { deleted: boolean; appliedAt: string }

/** 매칭 행(메모 제외 — `lib/matches/columns.ts`) + 클럽 이름(0152 — 볼 수 없는 클럽이면 null) */
const MATCH_COLUMNS = `${MATCH_BASE_COLUMNS}, club:clubs(name)` as const

/**
 * 매칭의 메모(0163) — **볼 수 있는 매칭의 것만** 돌아온다(참가자 · 공개 매칭 · 그 클럽의 회원, DB `can_see_match`).
 * `matches.notes`는 테이블에서 읽을 수 없다(0164). 메모가 없거나 볼 수 없는 매칭은 맵에 없다. 조회가 실패하면 메모 없이 그린다.
 */
async function fetchMatchNotes(ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map()
    const supabase = await createClient()
    const chunks: string[][] = []
    for (let i = 0; i < ids.length; i += MATCH_NOTES_BATCH) chunks.push(ids.slice(i, i + MATCH_NOTES_BATCH))
    const results = await Promise.all(chunks.map((chunk) => supabase.rpc('get_match_notes', { p_match_ids: chunk })))
    return new Map(results.flatMap(({ data }) => (data ?? []).map((row) => [row.match_id, row.notes] as const)))
}

export const PERSON_COLUMNS = 'id, name, nickname, profile_image, ntrp, personal_ntrp, personal_step, stats_hidden, dominant_hand, gender, deleted_at'
export type PersonRow = {
    id: string; name: string; nickname: string; profile_image: string | null; ntrp: number | null; personal_ntrp: number | null; personal_step: number | null
    stats_hidden: boolean; dominant_hand: string | null; gender: string | null; deleted_at: string | null
}

/**
 * 사람 한 명 — 참가자 표·신청 목록·대진 선수 풀·정산 명단 · 클럽 명단(`queries/clubs.ts`)이 같은 값을 읽는다. 성별은 이름 옆 '남'/'여'와 혼복 배치에 쓴다.
 * `name`은 **화면의 이름**(12-15 밤 — 남은 「닉네임(김*수)」, 나는 「닉네임(홍길동)」, 탈퇴는 「탈퇴한 회원」). 실명은 브라우저로 가지 않는다.
 * 게임에 넣을 때 DB는 회원 이름을 `users`에서 다시 읽으므로(`insert_game_players`) 이 값이 스냅샷이 되지 않는다.
 */
export function toPerson(u: PersonRow, viewerId: string): OpponentCandidate & { deleted: boolean } {
    return {
        id: u.id,
        name: memberLabel({ name: u.name, nickname: u.nickname, deleted: u.deleted_at != null }, { self: u.id === viewerId }),
        nickname: u.nickname,
        profileImage: u.profile_image ?? undefined,
        ntrp: u.ntrp ?? undefined,
        personalNtrp: u.personal_ntrp ?? undefined,
        personalStep: u.personal_step ?? undefined,
        statsHidden: u.stats_hidden,
        dominantHand: toDominantHand(u.dominant_hand),
        gender: u.gender === 'male' || u.gender === 'female' ? u.gender : undefined,
        deleted: u.deleted_at != null,
    }
}

/**
 * 매칭 한 건 — 로그인 회원이면 비공개 매칭도 행은 받는다(0099). 비공개의 명단·게임은 참가자에게만 보인다.
 * **「클럽 회원만」 매칭(0152)은 클럽 회원과 참가자에게만 행이 온다** — 그 밖의 회원에게는 없는 매칭이다(RLS `matches_select`).
 */
export async function fetchMatchById(matchId: string): Promise<TennisMatch | null> {
    const supabase = await createClient()
    // 메모는 행과 따로 온다(0163) — 한 물결에 함께 받는다. 볼 수 없는 매칭(참가 전의 비공개)은 메모 없이 온다
    const [{ data }, notes] = await Promise.all([
        supabase.from('matches').select(MATCH_COLUMNS).eq('id', matchId).maybeSingle(),
        fetchMatchNotes([matchId]),
    ])
    return data ? mapMatchRow({ ...data, notes: notes.get(data.id) ?? null }) : null
}

/**
 * 여러 매칭을 한 번에 — 경기 결과의 묶음 머리(제목·일시·길이·코트 번호)와 묶음 메모가 읽는다. 매칭은 로그인 회원 누구나 볼 수 있다(0099).
 * 메모는 볼 수 있는 매칭의 것만 붙는다(0163 — 나간 비공개 매칭의 메모는 오지 않는다).
 */
export async function fetchMatchesByIds(ids: string[]): Promise<Map<string, TennisMatch>> {
    if (ids.length === 0) return new Map()
    const supabase = await createClient()
    const [{ data }, notes] = await Promise.all([
        supabase.from('matches').select(MATCH_BASE_COLUMNS).in('id', ids),
        fetchMatchNotes(ids),
    ])
    return new Map((data ?? []).map((row) => [row.id, mapMatchRow({ ...row, notes: notes.get(row.id) ?? null })]))
}

/**
 * 매칭별 참가 인원(회원 + 명단의 비회원) — 경기 결과의 묶음 머리 「4명」. 명단을 볼 수 없는 매칭(나간 비공개 매칭)은
 * RLS가 0으로 준다 — 호출부(`groupGamesIntoSessions`)가 게임의 선수 수로 받친다.
 */
export async function fetchMatchHeadcounts(ids: string[]): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map()
    const supabase = await createClient()
    const { data } = await supabase.from('matches').select('id, members:match_members(count), guests:match_guests(count)').in('id', ids)
    return new Map((data ?? []).map((row) => [row.id, (row.members[0]?.count ?? 0) + (row.guests[0]?.count ?? 0)]))
}

/** 참가자 명단(호스트 먼저, 그다음 들어온 순) */
export async function fetchMatchMembers(matchId: string, viewerId: string): Promise<MatchMember[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('match_members')
        .select(`role, joined_at, users(${PERSON_COLUMNS})`)
        .eq('match_id', matchId)
        .order('joined_at')
    return (data ?? [])
        .flatMap((row) => {
            const u = row.users
            if (!u) return []
            const member: MatchMember = { ...toPerson(u as PersonRow, viewerId), role: row.role === 'host' ? 'host' : 'player' }
            return [member]
        })
        .sort((a, b) => Number(b.role === 'host') - Number(a.role === 'host'))
}

/** 명단의 비회원(0108) — 계정 없이 이름으로 오른 참가자. `addedBy`가 없으면 초대 링크로 스스로 등록했다 */
export type MatchGuest = {
    id: string
    name: string
    ntrp: number
    gender?: 'male' | 'female'
    hand?: 'right' | 'left'
    addedBy?: string
    addedByName?: string
}

/** 명단의 비회원(들어온 순). 비공개 매칭에 참가하기 전에는 RLS가 가린다 */
export async function fetchMatchGuests(matchId: string, viewerId: string): Promise<MatchGuest[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('match_guests')
        .select('id, name, ntrp, gender, hand, added_by, adder:users!match_guests_added_by_fkey(name, nickname, deleted_at)')
        .eq('match_id', matchId)
        .order('created_at')
    return (data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        ntrp: Number(row.ntrp),
        gender: row.gender === 'male' || row.gender === 'female' ? row.gender : undefined,
        hand: row.hand === 'right' || row.hand === 'left' ? row.hand : undefined,
        addedBy: row.added_by ?? undefined,
        // 「OO 추가」의 넣은 사람 — 회원이라 라벨로(비회원 이름은 그대로)
        addedByName: row.adder
            ? memberLabel({ name: row.adder.name, nickname: row.adder.nickname, deleted: row.adder.deleted_at != null }, { self: row.added_by === viewerId })
            : undefined,
    }))
}

/** 매칭 안의 게임(기록 순) — 스코어 없는 「예정」 게임도 함께(보드가 그린다) */
export async function fetchMatchGames(matchId: string, confirmed: boolean, viewerId: string): Promise<Game[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('games')
        .select('*, players:game_players(*)')
        .eq('match_id', matchId)
        .order('created_at')
    const games = (data ?? []).map((row) => mapGameRow(row, row.players, { matchConfirmed: confirmed }))
    // 선수·고친 사람의 이름은 라벨로(12-15 밤) — 스냅샷 실명이 보드로 가지 않는다
    return labelGamePlayers(games, await fetchMemberLabels(supabase, gameMemberIds(games), viewerId))
}

/**
 * memberCount = **참가 인원(회원 + 명단의 비회원, 0108)** — 정원과 견주는 수다.
 * 비공개 매칭에 참가하지 않았으면 null — 명단이 가려져 셀 수 없다(0명으로 보이면 거짓이다).
 * hosted = 내가 만든 매칭(목록의 「호스트」 칩 — 「참가 중」 대신).
 * hostName = 호스트의 **화면 이름**(「닉네임(김*수)」 — 12-11 목록 → 12-15 밤 어디서나). 실명은 여기서 가려 클라이언트(비밀번호 팝업)로도 넘어가지 않는다.
 * hostActive = 탈퇴하지 않은 호스트(쪽지로 묻기 링크를 둘지).
 */
export type MatchListItem = TennisMatch & { hostName: string; hostActive: boolean; memberCount: number | null; joined: boolean; applied: boolean; hosted: boolean }

/** 'YYYY-MM-DD'에서 며칠 옮긴 날 */
function shiftDay(iso: string, days: number): string {
    const d = new Date(`${iso}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + days)
    return d.toISOString().slice(0, 10)
}

/** 'YYYY-MM-DD' 하루 앞 */
const dayBefore = (iso: string) => shiftDay(iso, -1)

/**
 * 내가 참가한 **확정 전** 매칭 중 경기일이 어제~내일인 것 — 「게임 기록하기」가 지금 치는 매칭을 고르는 재료.
 * 여기서는 날짜로 넉넉히만 좁힌다(자정을 넘기는 경기 · 곧 시작할 경기) — 범위 판정은 `pickLiveMatch`(lib/games/live.ts).
 */
export async function fetchMyMatchesAround(viewerId: string): Promise<TennisMatch[]> {
    const supabase = await createClient()
    const today = todayIsoKst()
    const { data } = await supabase
        .from('matches').select(`${MATCH_BASE_COLUMNS}, match_members!inner(user_id)` as const)
        .eq('match_members.user_id', viewerId).is('confirmed_at', null)
        .gte('played_at', dayBefore(today)).lte('played_at', shiftDay(today, 1))
    return (data ?? []).map(mapMatchRow)
}

/**
 * **지금 치는 매칭**(없으면 null) — 판정은 `pickLiveMatch` 하나(`lib/games/live.ts`). `fetchMyMatchesAround`가 날짜로 넓게 받고
 * 시각으로 좁힌다. 쓰는 곳 둘: `/record`(그 매칭의 보드를 그린다)와 셀(`(main)/layout.tsx` — 하단 탭 가운데 시트의 「현재 진행 중인 매칭 기록」).
 */
export async function fetchMyLiveMatch(viewerId: string): Promise<TennisMatch | null> {
    return pickLiveMatch(await fetchMyMatchesAround(viewerId))
}

/**
 * 내가 참가한 매칭 · 내가 신청한 매칭의 id — **요청당 한 번**(`cache`). 홈은 한 요청에서 목록을 두 번 받는다
 * (내 매칭 + 전체 — 「나에게 맞는 매칭」, 12-23). 둘이 이 조회를 따로 하지 않게 묶었다. 둘은 서로를 기다리지 않는다(12-17 4단계).
 */
const fetchMyMatchIds = cache(async (viewerId: string) => {
    const supabase = await createClient()
    const [{ data: mine }, { data: applied }] = await Promise.all([
        supabase.from('match_members').select('match_id').eq('user_id', viewerId),
        supabase.from('match_applications').select('match_id').eq('user_id', viewerId),
    ])
    return { myIds: new Set((mine ?? []).map((r) => r.match_id)), appliedIds: new Set((applied ?? []).map((r) => r.match_id)) }
})

/**
 * 매칭 목록.
 *   · `all` — 목록: **일정이 끝나지 않은 매칭만, 임박한 순서로**(끝났는지는 화면이 `splitMatchesByEnd`로 가른다 — DB는 자정을 넘기는
 *     경기를 놓치지 않게 어제부터 받는다). 비공개 매칭도 자물쇠로 나온다(비밀번호로 들어온다, 0099). DB에서 걸러 정렬한다 —
 *     받아서 뒤집으면 예정이 많아질 때 정작 가까운 것이 잘린다.
 *   · `mine` — 내가 참가한 매칭 전부. 지난 것도 필요하다(경기 뒤 게임 기록·최종 확정). 화면이 예정(임박순) → 「지난 매칭」 구분 줄 → 지난(최근순)으로 잇는다.
 * 개수가 커지면 커서를 얹는다(지금은 100건).
 */
export async function fetchMatchList(viewerId: string, filter: 'all' | 'mine'): Promise<MatchListItem[]> {
    const supabase = await createClient()
    const { myIds, appliedIds } = await fetchMyMatchIds(viewerId)
    if (filter === 'mine' && myIds.size === 0) return []

    const base = supabase.from('matches').select(MATCH_LIST_COLUMNS)
    const query = filter === 'mine'
        ? base.in('id', [...myIds]).order('played_at', { ascending: false })
        : base.gte('played_at', dayBefore(todayIsoKst())).order('played_at').order('played_time', { nullsFirst: true })
    const { data } = await query.limit(100)
    return (data ?? []).map((row) => toMatchListItem(row, viewerId, myIds.has(row.id), appliedIds.has(row.id)))
}

const MATCH_LIST_COLUMNS = `${MATCH_BASE_COLUMNS}, club:clubs(name), host:users!matches_host_id_fkey(name, nickname, deleted_at), members:match_members(count), guests:match_guests(count)` as const

type MatchListRow = Parameters<typeof mapMatchRow>[0] & {
    host: { name: string; nickname: string | null; deleted_at: string | null } | null
    members: { count: number }[]
    guests: { count: number }[]
}

/** 목록 한 줄 — 호스트 이름은 여기서 가린다 */
function toMatchListItem(row: MatchListRow, viewerId: string, joined: boolean, applied: boolean): MatchListItem {
    return {
        ...mapMatchRow(row),
        // 탈퇴한 호스트는 익명화된 이름(「탈퇴한 회원」) 그대로 — 가릴 실명이 없다
        hostName: !row.host ? '' : memberLabel({ name: row.host.name, nickname: row.host.nickname, deleted: row.host.deleted_at != null }, { self: row.host_id === viewerId }),
        hostActive: !!row.host && !row.host.deleted_at,
        memberCount: row.is_listed || joined ? (row.members[0]?.count ?? 0) + (row.guests[0]?.count ?? 0) : null,
        joined,
        applied,
        hosted: row.host_id === viewerId,
    }
}

/** 매칭 한 건을 목록 줄 모양으로 — 커뮤니티 글에 붙은 매칭 카드가 쓴다. 지워졌으면 null */
export async function fetchMatchListItem(viewerId: string, matchId: string): Promise<MatchListItem | null> {
    const supabase = await createClient()
    const [rowRes, memberRes, appliedRes] = await Promise.all([
        supabase.from('matches').select(MATCH_LIST_COLUMNS).eq('id', matchId).maybeSingle(),
        supabase.from('match_members').select('match_id').eq('match_id', matchId).eq('user_id', viewerId).maybeSingle(),
        supabase.from('match_applications').select('match_id').eq('match_id', matchId).eq('user_id', viewerId).maybeSingle(),
    ])
    if (!rowRes.data) return null
    return toMatchListItem(rowRes.data, viewerId, memberRes.data != null, appliedRes.data != null)
}

/**
 * 한 클럽의 매칭(0152) — 클럽 화면의 매칭 탭. 꼬리표가 그 클럽인 매칭을 최근 일정부터 100건(화면이 예정 / 지난으로 가른다).
 * 「클럽 회원만」 매칭은 클럽 회원 · 참가자에게만 온다(RLS) — 여기서 따로 거르지 않는다.
 */
export async function fetchClubMatches(viewerId: string, clubId: string): Promise<MatchListItem[]> {
    const supabase = await createClient()
    const [{ myIds, appliedIds }, { data }] = await Promise.all([
        fetchMyMatchIds(viewerId),
        supabase.from('matches').select(MATCH_LIST_COLUMNS).eq('club_id', clubId).order('played_at', { ascending: false }).limit(100),
    ])
    return (data ?? []).map((row) => toMatchListItem(row, viewerId, myIds.has(row.id), appliedIds.has(row.id)))
}

/**
 * 내가 호스트인 **확정 전** 매칭 — 커뮤니티 글에 붙일 수 있는 것(DB `assert_post_input`의 거울). 가까운 일정부터.
 * 「클럽 회원만」 매칭은 뺀다(0152 — 모두가 읽는 글에 붙이지 않는다).
 */
export async function fetchMyOpenHostedMatches(viewerId: string): Promise<TennisMatch[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('matches').select(MATCH_BASE_COLUMNS).eq('host_id', viewerId).is('confirmed_at', null).eq('club_only', false)
        .gte('played_at', dayBefore(todayIsoKst())).order('played_at').order('played_time', { nullsFirst: true }).limit(30)
    return (data ?? []).map(mapMatchRow)
}

/** 호스트가 보는 참가 신청 목록(신청 순). 호스트가 아니면 RLS가 본인 신청만 준다 */
export async function fetchMatchApplicants(matchId: string, viewerId: string): Promise<MatchApplicant[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('match_applications')
        .select(`created_at, users(${PERSON_COLUMNS})`)
        .eq('match_id', matchId)
        .order('created_at')
    return (data ?? []).flatMap((row) => (row.users ? [{ ...toPerson(row.users as PersonRow, viewerId), appliedAt: row.created_at }] : []))
}

/** 내가 이 매칭에 신청해 두었나 */
export async function fetchHasApplied(matchId: string, viewerId: string): Promise<boolean> {
    const supabase = await createClient()
    const { data } = await supabase.from('match_applications').select('match_id').eq('match_id', matchId).eq('user_id', viewerId).maybeSingle()
    return !!data
}

/** 초대 링크 토큰 — 호스트에게만(아니면 null) */
export async function fetchInviteToken(matchId: string): Promise<string | null> {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_match_invite_token', { p_match_id: matchId })
    return error ? null : data
}
