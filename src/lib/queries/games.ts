import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { parseSnapshot, type GameEdit } from '@/lib/games/history'
import { gameMemberIds, labelGamePlayers } from '@/lib/games/labels'
import { mapGameRow, mapGamesJson } from '@/lib/games/map'
import { maskName } from '@/lib/profile/mask-name'
import { fetchMemberLabels } from '@/lib/queries/member-labels'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/types/supabase'
import type { Game, MatchType, CourtSurface } from '@/types'

/**
 * 한 회원이 뛴 게임 전부(최신순) — 통계·전적 목록·홈의 재료. 본인은 언제나, 타인은 통계 비공개·탈퇴면 빈 배열
 * (`get_user_games`가 가른다). 관점은 호출부가 `toPersonalMatches`로 만든다.
 * 회원 선수의 이름은 `viewerId`가 보는 라벨로 바꿔 준다(12-15 밤 — 남은 「닉네임(김*수)」, 비회원 그대로).
 */
export async function fetchUserGames(userId: string, viewerId: string): Promise<Game[]> {
    return labelUserGames(await fetchUserGamesRaw(userId), viewerId)
}

/**
 * `get_user_games` RPC 그대로 — 이름 라벨을 아직 붙이지 않은 전적.
 * 라벨 조회를 다른 조회와 **한 물결에 묶으려면** 둘을 나쳐 불러야 한다(12-17 4단계 — 통계 번들이 라벨과
 * 회원 이름표를 함께 받는다). 이름 라벨 없이 화면에 싣지 않는다(남의 실명이 그대로 간다).
 */
export async function fetchUserGamesRaw(userId: string): Promise<Game[]> {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_user_games', { p_user_id: userId })
    return error ? [] : mapGamesJson(data)
}

/** 게임의 회원 선수 이름을 보는 사람의 라벨로 — 이름 조회 한 번(`fetchMemberLabels`) */
export async function labelUserGames(games: Game[], viewerId: string): Promise<Game[]> {
    const supabase = await createClient()
    return labelGamePlayers(games, await fetchMemberLabels(supabase, gameMemberIds(games), viewerId))
}

/**
 * 테이블에서 직접 읽는 판본 — 레이팅 재계산 전용. service_role 클라이언트(RLS 우회)로 남의 게임도 읽어야 해서
 * `auth.uid()`에 기대는 RPC를 쓸 수 없다. 사용자 클라이언트를 넘기면 RLS가 본인이 뛴 게임으로 좁힌다.
 *
 * ⚠ **조회 실패는 `null`**로 돌려준다(0건과 가른다) — 12-17 3단계에서 찾은 구멍: 실패를 0건으로 오해하면
 * 재계산이 「이 사람은 게임이 없다」고 정하고 캐시 두 실(`personal_ntrp`·`personal_step`)을 **null로 덮어쓴다**.
 */
export async function fetchGamesByPlayer(supabase: SupabaseClient<Database>, userId: string): Promise<Game[] | null> {
    const { data: seats, error: seatsError } = await supabase.from('game_players').select('game_id').eq('user_id', userId)
    if (seatsError) return null
    const ids = (seats ?? []).map((s) => s.game_id)
    if (ids.length === 0) return []
    const { data, error } = await supabase.from('games').select('*, players:game_players(*)').in('id', ids)
    if (error) return null
    return (data ?? []).map((row) => mapGameRow(row, row.players))
}

/** 기록·매칭 폼의 기본값 재료 — 최근에 쓴 코트명(중복 제거)과 마지막 경기의 표면·코트 */
export type GameDefaults = { surface: CourtSurface | ''; courtName: string; recentCourtNames: string[] }

/**
 * 기록·매칭 폼의 초기값 재료 — **내 최근 게임의 표면·코트명만** 읽는다(12-17 4단계).
 * 예전에는 세 화면(`/matches/new` · 매칭 수정 · 게 경기 수정)이 `fetchUserGames`(전 게임 RPC + 선수 이름 라벨 조회)를
 * 불러 그중 앞 몇 줄만 쓰고 버렸다 — 폼 하나를 열 때마다 전적 전체를 받은 것이다.
 * 범위는 RPC와 같게 둔다(`get_user_games`도 「예정」 게임은 뺀다) — 점이 없는 대진이 기본값이 되지 않게.
 */
export async function fetchGameDefaults(viewerId: string, limit = 8): Promise<GameDefaults> {
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('games')
        .select('court_name, surface, sets, players:game_players!inner(user_id)')
        .eq('players.user_id', viewerId)
        .order('created_at', { ascending: false })
        .limit(60)
    if (error || !data) return { surface: '', courtName: '', recentCourtNames: [] }
    const rows = data.filter((row) => Array.isArray(row.sets) && row.sets.length > 0)
    const courtNames = [...new Set(rows.flatMap((row) => (row.court_name ? [row.court_name] : [])))].slice(0, limit)
    const last = rows[0]
    return {
        surface: (last?.surface as CourtSurface | null) ?? '',
        courtName: last?.court_name ?? '',
        recentCourtNames: courtNames,
    }
}

/** 게임 한 건(수정 화면) — RLS가 볼 수 있는 사람(참가자·매칭 멤버)으로 좁힌다. */
export async function fetchGameById(gameId: string, viewerId: string): Promise<Game | null> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('games')
        .select('*, players:game_players(*), match:matches(confirmed_at)')
        .eq('id', gameId)
        .maybeSingle()
    if (!data) return null
    const game = mapGameRow(data, data.players, { matchConfirmed: data.match?.confirmed_at != null })
    return labelGamePlayers([game], await fetchMemberLabels(supabase, gameMemberIds([game]), viewerId))[0]
}

/**
 * 내 묶음에 붙을 수정 기록(0105, 최근 300줄) — 내가 선수였던 게임의 기록 + 내가 뛴 매칭의 기록.
 * 볼 수 있는 범위는 RLS가 정한다(`game_edits_select`). 고친 사람 이름은 한 번에 읽어 붙인다.
 */
export async function fetchGameEdits(viewerId: string, matchIds: string[]): Promise<GameEdit[]> {
    const supabase = await createClient()
    const base = supabase.from('game_edits').select('*').order('created_at', { ascending: false }).limit(300)
    const { data } = await (matchIds.length > 0
        ? base.or(`member_ids.cs.{${viewerId}},match_id.in.(${matchIds.join(',')})`)
        : base.contains('member_ids', [viewerId]))
    const rows = data ?? []
    // 고친 사람 · 스냅샷의 회원 선수 이름은 라벨로(12-15 밤) — 스냅샷 실명이 브라우저로 가지 않는다
    const snapshots = rows.flatMap((r) => [parseSnapshot(r.before), ...(r.after == null ? [] : [parseSnapshot(r.after)])])
    const ids = [...rows.flatMap((r) => (r.actor_id ? [r.actor_id] : [])), ...snapshots.flatMap((s) => s.players.flatMap((p) => (p.userId ? [p.userId] : [])))]
    const nameOf = await fetchMemberLabels(supabase, ids, viewerId)
    const label = (s: ReturnType<typeof parseSnapshot>) => ({
        ...s, players: s.players.map((p) => (p.userId ? { ...p, name: nameOf.get(p.userId) ?? maskName(p.name) } : p)),
    })
    return rows.map((r) => ({
        id: r.id,
        gameId: r.game_id,
        matchId: r.match_id ?? undefined,
        actorName: r.actor_id ? nameOf.get(r.actor_id) : undefined,
        action: r.action === 'delete' ? 'delete' : 'edit',
        before: label(parseSnapshot(r.before)),
        after: r.after == null ? undefined : label(parseSnapshot(r.after)),
        matchType: r.match_type as MatchType,
        playedAt: r.played_at,
        playedTime: r.played_time?.slice(0, 5) ?? undefined,
        courtName: r.court_name ?? undefined,
        courtNo: r.court_no ?? undefined,
        createdAt: r.created_at,
    }))
}