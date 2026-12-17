import 'server-only'

import { assembleAnalytics, type AnalyticsBundle } from '@/lib/analytics/bundle'
import { toPersonalMatches } from '@/lib/games/perspective'
import { fetchUserGamesRaw, labelUserGames } from '@/lib/queries/games'
import { buildUserMap } from '@/lib/queries/_shared'

export type { AnalyticsBundle } from '@/lib/analytics/bundle'

// ── 번들 fetch ────────────────────────────────────────────────────────────

/**
 * 통계의 재료 한 벌 — **순차 왕복 둘**(12-17 4단계, 예전엔 셋).
 *
 *   ① `get_user_games` — 그 사람이 뛴 게임 전부(통계 비공개·탈퇴면 빈 배열)
 *   ② **한 물결에 둘**: 선수 이름 라벨(`fetchMemberLabels`) + 상대·파트너의 회원 행(`fetchUsersByIds`)
 *
 * 예전에는 라벨을 기다린 뒤에야 `buildUserMap`을 불렀다(라벨 결합 → 이름표 조회 = 3물결).
 * 두 조회는 서로를 기다릴 이유가 없다 — 필요한 id는 게임에서 바로 나온다(관점 변환은 순수 함수).
 * 라벨은 화면으로 가는 이름이라 반드시 붙인 뒤에 집계한다(비회원 이름만 그대로).
 */
export async function fetchAnalyticsBundle(userId: string, viewerId: string): Promise<AnalyticsBundle> {
    const raw = await fetchUserGamesRaw(userId)
    // 상대·파트너 id는 라벨과 무관하다 — 이름표 조회를 라벨과 같은 물결에 두려고 먼저 뽑는다
    const ids = new Set<string>()
    for (const pm of toPersonalMatches(raw, userId)) {
        if (pm.opponentUserId) ids.add(pm.opponentUserId)
        if (pm.opponent2UserId) ids.add(pm.opponent2UserId)
        if (pm.partnerUserId) ids.add(pm.partnerUserId)
    }
    ids.delete(userId)
    const [games, userMap] = await Promise.all([
        labelUserGames(raw, viewerId),
        // 이름표도 화면 이름(라벨)로 — `buildUserMap`이 `memberLabel`을 거친다(남의 실명을 싣지 않는다)
        buildUserMap(userId, viewerId, [...ids]),
    ])
    return { ...assembleAnalytics(games, userId), userMap }
}
