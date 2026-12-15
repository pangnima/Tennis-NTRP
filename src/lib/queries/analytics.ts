import 'server-only'

import { assembleAnalytics, type AnalyticsBundle } from '@/lib/analytics/bundle'
import { fetchUserGames } from '@/lib/queries/games'
import { buildUserMap, extractUnifiedH2hIds } from '@/lib/queries/_shared'

export type { AnalyticsBundle } from '@/lib/analytics/bundle'

// ── 번들 fetch ────────────────────────────────────────────────────────────

export async function fetchAnalyticsBundle(userId: string, viewerId: string): Promise<AnalyticsBundle> {
    // 본인·타인 모두 get_user_games(통계 비공개·탈퇴면 빈 배열) — 집계는 순수 함수 `assembleAnalytics`
    const core = assembleAnalytics(await fetchUserGames(userId, viewerId), userId)

    // userMap: H2H 상대 + 복식 파트너(파트너 추천 카드 이름 표시용)
    const partnerUserIds = core.personalMatches.flatMap((pm) => (pm.partnerUserId ? [pm.partnerUserId] : []))
    const opponentUserIds = extractUnifiedH2hIds(core.h2hList)
    const userMap = await buildUserMap(userId, viewerId, [...opponentUserIds, ...partnerUserIds])

    return { ...core, userMap }
}
