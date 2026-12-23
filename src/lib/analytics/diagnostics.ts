import type { BundleWithPersonal, BundleWithUserMap } from '@/lib/analytics/shared'
import { aggregateRecentForm } from '@/lib/analytics/form'
import { aggregateByNtrpDiff } from '@/lib/analytics/ntrp'
import { aggregateBySurface } from '@/lib/analytics/surface'
import { formatRecord } from '@/lib/design/outcome'
import { SURFACE_LABELS } from '@/lib/design/surface'

export type DiagnosticItem = {
    label: string
    description: string
}

export type DiagnosisResult = {
    strengths: DiagnosticItem[]
    weaknesses: DiagnosticItem[]
}

// 진단 임계값 — 사각지대 없이 명백한 패턴이 노출되도록 한 곳에서 관리(추후 튜닝 용이).
const TH = {
    // 최근 폼: 최소 게임 수 + 승패 차
    formMinGames: 5,
    formDiff: 2,
    // NTRP 강자 상대: 최소 경기 + 강/약 승률
    strongerMinGames: 5,
    strongerStrong: 40,
    strongerWeak: 25,
    // NTRP 하위 상대: 최소 경기 + 취약 승률
    weakerMinGames: 5,
    weakerWeak: 45,
    // 표면: 최소 경기 + 강/약 승률
    surfaceMinGames: 3,
    surfaceStrong: 55,
    surfaceWeak: 35,
} as const

/**
 * 판정의 표본은 **승패가 갈린 게임**만 센다(12-24) — 승률은 무승부를 빼고 계산하므로, 표본을 전체 게임으로 세면
 * 다섯 번 모두 비긴 사람에게 「0% 승률 — 강자 상대 약세」가 떴다(진 적이 없는데 약점).
 */
const decided = (wl: { wins: number; losses: number }) => wl.wins + wl.losses

export function diagnoseStrengthsWeaknesses(
    bundle: BundleWithPersonal & BundleWithUserMap,
    userNtrp: number | null,
): DiagnosisResult {
    const strengths: DiagnosticItem[] = []
    const weaknesses: DiagnosticItem[] = []

    const form = aggregateRecentForm(bundle)
    const ntrp = aggregateByNtrpDiff(bundle, userNtrp)
    const surface = aggregateBySurface(bundle)

    // 최근 폼 진단
    if (form.last10.length >= TH.formMinGames) {
        if (form.recentWins - form.recentLosses >= TH.formDiff) {
            strengths.push({ label: '최근 상승세', description: `최근 ${form.last10.length}게임 ${formatRecord(form.recentWins, form.recentLosses, form.recentDraws)}로 좋은 흐름을 유지하고 있습니다.` })
        } else if (form.recentLosses - form.recentWins >= TH.formDiff) {
            weaknesses.push({ label: '최근 하락세', description: `최근 ${form.last10.length}게임 ${formatRecord(form.recentWins, form.recentLosses, form.recentDraws)} — 패턴 점검이 필요합니다.` })
        }
    }

    // 강자 상대 성과 진단 (최소 N경기) — 사각지대 없이 강/약 모두 포착
    if (decided(ntrp.stronger) >= TH.strongerMinGames) {
        if (ntrp.stronger.winRate >= TH.strongerStrong) {
            strengths.push({ label: '강자 킬러', description: `NTRP 상위 상대에게 ${ntrp.stronger.total}게임 ${ntrp.stronger.winRate}% 승률 — 업셋 능력이 뛰어납니다.` })
        } else if (ntrp.stronger.winRate <= TH.strongerWeak) {
            weaknesses.push({ label: '강자 상대 약세', description: `NTRP 상위 상대에게 ${ntrp.stronger.total}게임 ${ntrp.stronger.winRate}% 승률에 그칩니다. 전략적 접근이 필요합니다.` })
        }
    }

    // 하위 상대 취약 진단 (이겨야 할 상대를 놓치는 패턴)
    if (decided(ntrp.weaker) >= TH.weakerMinGames && ntrp.weaker.winRate <= TH.weakerWeak) {
        weaknesses.push({ label: '하위 상대 취약', description: `NTRP 하위 상대에게 ${ntrp.weaker.total}게임 ${ntrp.weaker.winRate}% 승률 — 이겨야 할 게임을 놓치고 있습니다.` })
    }

    // 코트 표면 강세/약세 진단
    const surfaceEntries = (Object.entries(surface) as [string, { wins: number; losses: number; total: number; winRate: number }][])
        .filter(([key, wl]) => key !== 'unknown' && decided(wl) >= TH.surfaceMinGames)

    if (surfaceEntries.length > 0) {
        const best = surfaceEntries.reduce((a, b) => a[1].winRate >= b[1].winRate ? a : b)
        const worst = surfaceEntries.reduce((a, b) => a[1].winRate <= b[1].winRate ? a : b)

        // SURFACE_LABELS 공용 상수 사용 (surface.ts에서 단일 관리)
        const surfaceLabel = (key: string) => SURFACE_LABELS[key] ?? key

        if (best[1].winRate >= TH.surfaceStrong) {
            strengths.push({ label: `${surfaceLabel(best[0])} 강세`, description: `${surfaceLabel(best[0])}에서 ${best[1].winRate}% 승률로 가장 좋은 성적을 보입니다.` })
        }
        if (worst[0] !== best[0] && worst[1].winRate <= TH.surfaceWeak) {
            weaknesses.push({ label: `${surfaceLabel(worst[0])} 약세`, description: `${surfaceLabel(worst[0])}에서 ${worst[1].winRate}% 승률 — 해당 표면 적응 훈련이 도움이 됩니다.` })
        }
    }

    return { strengths, weaknesses }
}
