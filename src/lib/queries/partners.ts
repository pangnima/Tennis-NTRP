import 'server-only'

import { aggregateRecentPartners, RECENT_PARTNER_LIMIT } from '@/lib/matches/recent-partners'
import { memberLabel } from '@/lib/profile/mask-name'
import { createClient } from '@/lib/supabase/server'

/** 최근 게임 몇 건에서 찾나 — 예정 게임을 거르고도 「최근에 함께 친 사람」 여덟을 채울 만큼 */
const RECENT_GAMES = 80

/**
 * 내가 최근에 함께 친 회원(최근순 8명) — 호스트의 [회원 초대] 팝업 「최근 함께 친 사람」.
 * 이름은 **라벨**(「닉네임(김*수)」)로 바꿔 준다 — 남의 실명을 브라우저로 보내지 않는다. 탈퇴한 회원 · 비회원은 없다.
 * 왕복 둘: ① 내가 든 최근 게임(스코어가 있는 것만 — 예정 대진은 친 것이 아니다) ② 그 게임들의 선수 + 이름.
 * 조인 필터(`players.user_id = 나`) 때문에 ①의 선수에는 내 행만 온다 — 그래서 선수는 ②에서 따로 읽는다.
 */
export async function fetchRecentPartners(viewerId: string, limit = RECENT_PARTNER_LIMIT): Promise<{ userId: string; name: string }[]> {
    const supabase = await createClient()
    const { data: mine } = await supabase
        .from('games')
        .select('id, played_at, sets, players:game_players!inner(user_id)')
        .eq('players.user_id', viewerId)
        .order('played_at', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(RECENT_GAMES)
    const played = (mine ?? []).filter((g) => Array.isArray(g.sets) && g.sets.length > 0)
    if (played.length === 0) return []

    const { data: seats } = await supabase
        .from('game_players')
        .select('game_id, user_id, users(name, nickname, deleted_at)')
        .in('game_id', played.map((g) => g.id))
        .not('user_id', 'is', null)
    const byGame = new Map<string, { userId: string; name: string; deleted: boolean }[]>()
    for (const seat of seats ?? []) {
        if (!seat.user_id || !seat.users) continue
        const deleted = seat.users.deleted_at != null
        const name = memberLabel({ name: seat.users.name, nickname: seat.users.nickname, deleted }, { self: seat.user_id === viewerId })
        byGame.set(seat.game_id, [...(byGame.get(seat.game_id) ?? []), { userId: seat.user_id, name, deleted }])
    }
    const games = played.map((g) => ({ playedAt: g.played_at, players: byGame.get(g.id) ?? [] }))
    return aggregateRecentPartners(games, viewerId, limit).map((p) => ({ userId: p.userId, name: p.name }))
}
