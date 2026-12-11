import { winRateOf } from '@/lib/stats'
import type { CourtSurface } from '@/types'
import {
    type WinLoss, type BundleWithPersonal, emptyWL, addOutcome, outcomeOf,
} from '@/lib/analytics/shared'

export type { WinLoss }

export type SurfaceStats = Record<'hard' | 'clay' | 'grass' | 'other' | 'unknown', WinLoss>

export function aggregateBySurface(bundle: BundleWithPersonal): SurfaceStats {
    const result: SurfaceStats = {
        hard: emptyWL(),
        clay: emptyWL(),
        grass: emptyWL(),
        other: emptyWL(),
        unknown: emptyWL(),
    }

    for (const pm of bundle.personalMatches) {
        const surface: CourtSurface | 'unknown' = pm.surface ?? 'unknown'
        const wl = result[surface]
        addOutcome(wl, outcomeOf(pm))
    }

    for (const key of Object.keys(result) as (CourtSurface | 'unknown')[]) {
        const wl = result[key]
        wl.winRate = winRateOf(wl.wins, wl.losses) ?? 0
    }

    return result
}
