/**
 * 통계의 재료 묶음 — 게임 목록에서 순수하게 만드는 부분. DB에서 읽는 것은 `userMap`뿐이라 그것만 밖에서 받는다
 * (`fetchAnalyticsBundle` = 이것 + DB의 회원 · 예시 조각 = 이것 + 예시 회원).
 */
import { buildHeadToHeadList, type UnifiedHeadToHead } from '@/lib/analytics/head-to-head'
import { aggregateByMatchType, toQuadStats, type QuadStats } from '@/lib/analytics/match-type'
import { toPersonalMatches } from '@/lib/games/perspective'
import { explodePersonalMatchSets } from '@/lib/personal-matches/explode'
import type { SettledPersonalMatch } from '@/lib/personal-matches/winner'
import type { Game, PersonalMatch, User } from '@/types'

export type AnalyticsCore = {
    stats: QuadStats
    h2hList: UnifiedHeadToHead[]
    // 표시용 원본 (레코드 1건 = 카드 1개)
    personalMatches: PersonalMatch[]
    // 통계·레이팅용 분해본(게임 1건 = 세트 1개 + winner). 집계 함수는 전부 이것을 읽는다
    personalGames: SettledPersonalMatch[]
}

export type AnalyticsBundle = AnalyticsCore & { userMap: Map<string, User> }

/** 0096 — 게임은 한 번만 저장되고 관점은 여기서 만든다 */
export function assembleAnalytics(games: Game[], viewerId: string): AnalyticsCore {
    const personalMatches = toPersonalMatches(games, viewerId)
    const personalGames = explodePersonalMatchSets(personalMatches)
    const stats = toQuadStats(aggregateByMatchType({ personalMatches: personalGames }))
    const h2hList = buildHeadToHeadList({ personalMatches: personalGames })
    return { stats, h2hList, personalMatches, personalGames }
}
