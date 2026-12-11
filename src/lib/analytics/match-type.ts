import type { MatchType } from '@/types'
import { winRateOf } from '@/lib/stats'
import {
    type WinLoss, type BundleWithPersonal, emptyWL, addOutcome, outcomeOf,
} from '@/lib/analytics/shared'

export type { WinLoss }

export type MatchTypeSummary = Record<MatchType, WinLoss>

/** 종목 넷의 전적 — 전적 카드(`StatsQuadGrid`)의 prop 이름 그대로 */
export type QuadStats = {
    singles: WinLoss
    menDoubles: WinLoss
    womenDoubles: WinLoss
    mixedDoubles: WinLoss
}

export function toQuadStats(summary: MatchTypeSummary): QuadStats {
    return {
        singles: summary.singles,
        menDoubles: summary.men_doubles,
        womenDoubles: summary.women_doubles,
        mixedDoubles: summary.mixed_doubles,
    }
}

export function aggregateByMatchType(bundle: BundleWithPersonal): MatchTypeSummary {
    const result: MatchTypeSummary = {
        singles: emptyWL(),
        men_doubles: emptyWL(),
        women_doubles: emptyWL(),
        mixed_doubles: emptyWL(),
    }

    for (const pm of bundle.personalMatches) {
        const wl = result[pm.matchType]
        addOutcome(wl, outcomeOf(pm))
    }

    for (const key of Object.keys(result) as MatchType[]) {
        const wl = result[key]
        wl.winRate = winRateOf(wl.wins, wl.losses) ?? 0
    }

    return result
}
