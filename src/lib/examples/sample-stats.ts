/**
 * 예시 게임을 **실제 집계 함수**에 넣어 낸 값 — 예시 조각(홈·경기 결과·통계)이 그리는 것 전부.
 * 숫자를 손으로 적지 않는다: 게임 수·승률·NTRP·티어가 같은 게임에서 나와 서로 어긋나지 않고, 집계 규칙이 바뀌면 예시도 따라간다.
 */
import { assembleAnalytics } from '@/lib/analytics/bundle'
import { diagnoseStrengthsWeaknesses } from '@/lib/analytics/diagnostics'
import { aggregatePartnerChemistry } from '@/lib/analytics/partner-chemistry'
import { selectRivals } from '@/lib/analytics/rival'
import { aggregateBySurface } from '@/lib/analytics/surface'
import { aggregateMonthOfYearStats, aggregateWeekOfYearStats, aggregateWeekdayStats, listMatchYears } from '@/lib/analytics/trend-stats'
import { groupGamesIntoSessions } from '@/lib/games/list'
import { summarizeGames } from '@/lib/games/summary'
import { replayPersonalRatings } from '@/lib/rating/personal-rating'
import { buildSampleGames, buildSampleMatches, SAMPLE_ME, SAMPLE_USER_MAP, SAMPLE_VIEWER_ID } from './sample-games'

export function buildSampleStats(today: string) {
    const games = buildSampleGames(today)
    const core = assembleAnalytics(games, SAMPLE_VIEWER_ID)
    const bundle = { personalMatches: core.personalMatches }
    const userMap = SAMPLE_USER_MAP
    const ntrpMap = new Map([...userMap.entries()].map(([id, u]) => [id, { ntrp: u.ntrp }]))
    const rating = replayPersonalRatings(core.personalMatches, SAMPLE_ME.ntrp, (id) => userMap.get(id)?.ntrp)

    return {
        today,
        userMap,
        viewerId: SAMPLE_VIEWER_ID,
        /** 홈의 숫자 셋 */
        summary: summarizeGames(games, SAMPLE_VIEWER_ID),
        rating,
        /** 경기 결과의 묶음(최신순) — 매칭 묶음은 남이 연 매칭(구분 「게스트」) */
        sessions: groupGamesIntoSessions(games, buildSampleMatches(today), new Set(), new Map()),
        trendYears: listMatchYears(bundle).map((year) => ({
            year,
            daily: aggregateWeekdayStats(bundle, year),
            weekly: aggregateWeekOfYearStats(bundle, year),
            monthly: aggregateMonthOfYearStats(bundle, year),
        })),
        rivals: selectRivals(bundle, core.h2hList, userMap),
        chemistry: aggregatePartnerChemistry(bundle, SAMPLE_ME.gender),
        diagnosis: diagnoseStrengthsWeaknesses({ ...bundle, userMap: ntrpMap }, SAMPLE_ME.ntrp),
        surfaceStats: aggregateBySurface(bundle),
    }
}

export type SampleStats = ReturnType<typeof buildSampleStats>
