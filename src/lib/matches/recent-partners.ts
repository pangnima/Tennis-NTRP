/**
 * 「최근 함께 친 사람」 — 호스트의 [회원 초대] 팝업이 검색 없이 한 번에 고르게 한다(순수 집계).
 * 파트너였든 상대였든 **같은 게임에 있던 회원**을 센다. 비회원(계정 없음)과 탈퇴한 회원은 초대할 수 없어 뺀다.
 */
export type PartnerGame = {
    /** 'YYYY-MM-DD' */
    playedAt: string
    players: { userId?: string | null; name: string; deleted?: boolean }[]
}

export type RecentPartner = { userId: string; name: string; games: number; lastPlayedAt: string }

export const RECENT_PARTNER_LIMIT = 8

/** 정렬: 마지막으로 함께 친 날(최근 먼저) → 함께 친 게임 수(많은 순) → 이름(가나다) */
export function aggregateRecentPartners(games: PartnerGame[], viewerId: string, limit = RECENT_PARTNER_LIMIT): RecentPartner[] {
    const byUser = new Map<string, RecentPartner>()
    for (const game of games) {
        // 내가 뛰지 않은 게임은 「함께 친」 것이 아니다
        if (!game.players.some((p) => p.userId === viewerId)) continue
        // 한 게임에 같은 회원이 두 번 나올 수는 없지만, 세는 단위가 게임이라 게임마다 한 번만 센다
        const seen = new Set<string>()
        for (const p of game.players) {
            if (!p.userId || p.userId === viewerId || p.deleted || seen.has(p.userId)) continue
            seen.add(p.userId)
            const prev = byUser.get(p.userId)
            if (!prev) byUser.set(p.userId, { userId: p.userId, name: p.name, games: 1, lastPlayedAt: game.playedAt })
            else {
                prev.games += 1
                if (game.playedAt > prev.lastPlayedAt) prev.lastPlayedAt = game.playedAt
            }
        }
    }
    return [...byUser.values()]
        .sort((a, b) => b.lastPlayedAt.localeCompare(a.lastPlayedAt) || b.games - a.games || a.name.localeCompare(b.name, 'ko'))
        .slice(0, Math.max(0, limit))
}
