/**
 * 통계 화면이 그리는 집계 한 벌 — 재료 묶음(`AnalyticsBundle`)에서 카드마다의 값을 만든다(순수).
 * 화면(`PersonalAnalyticsSection`)은 이 결과를 카드에 꽂기만 한다.
 */
import type { AnalyticsBundle } from '@/lib/analytics/bundle'
import { diagnoseStrengthsWeaknesses } from '@/lib/analytics/diagnostics'
import { aggregateByDoublesCourtSide } from '@/lib/analytics/doubles-court'
import { aggregateHourHeatmap } from '@/lib/analytics/hour-heatmap'
import { aggregateByNtrpDiff } from '@/lib/analytics/ntrp'
import { aggregateByOpponentHand } from '@/lib/analytics/opponent-hand'
import { aggregatePartnerChemistry } from '@/lib/analytics/partner-chemistry'
import { selectRivals } from '@/lib/analytics/rival'
import { aggregateBySurface } from '@/lib/analytics/surface'
import { aggregateMonthOfYearStats, aggregateWeekOfYearStats, aggregateWeekdayStats, listMatchYears } from '@/lib/analytics/trend-stats'
import { effectiveNtrp } from '@/lib/rating/display'
import { replayPersonalRatings } from '@/lib/rating/personal-rating'
import type { User } from '@/types'

export function buildStatsView(bundle: AnalyticsBundle, me: User, today: string) {
    const games = { personalMatches: bundle.personalMatches }
    // NTRP 차이 분석은 경기로 움직인 NTRP(personalNtrp 우선) 기준 — 실제 실력 대비 성적
    const ntrpUserMap = new Map([...bundle.userMap.entries()].map(([id, u]) => [id, { ntrp: effectiveNtrp(u) }]))
    const myNtrp = effectiveNtrp(me) || null
    const withNtrp = { ...games, userMap: ntrpUserMap }

    return {
        games,
        surfaceStats: aggregateBySurface(games),
        ntrpStats: aggregateByNtrpDiff(withNtrp, myNtrp),
        diagnosis: diagnoseStrengthsWeaknesses(withNtrp, myNtrp),
        opponentHandStats: aggregateByOpponentHand({ ...games, userMap: bundle.userMap }),
        doublesCourtStats: aggregateByDoublesCourtSide(games),
        trendYears: listMatchYears(games).map((year) => ({
            year,
            daily: aggregateWeekdayStats(games, year),
            weekly: aggregateWeekOfYearStats(games, year),
            monthly: aggregateMonthOfYearStats(games, year),
        })),
        weeklyHeatmap: aggregateHourHeatmap(games, today, 28),   // 최근 4주
        monthlyHeatmap: aggregateHourHeatmap(games, today, 182), // 최근 약 6개월
        rivals: selectRivals(games, bundle.h2hList, bundle.userMap),
        chemistry: aggregatePartnerChemistry(games, me.gender),
        // 경기 승패로 움직이는 NTRP(매번 계산)
        rating: replayPersonalRatings(bundle.personalMatches, me.ntrp ?? null, (id) => bundle.userMap.get(id)?.ntrp),
    }
}
