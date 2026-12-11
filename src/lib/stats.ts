/** 승패 한 벌 — 통계의 집계 단위(종목별·표면별·상대 수준별 …)와 전적 카드가 함께 읽는다 */
export type WinLoss = {
    wins: number
    losses: number
    draws: number
    total: number
    winRate: number   // 무승부를 뺀 승률(%)
}

/**
 * 승률(%) — 무승부는 분모에서 뺀다(승 ÷ (승 + 패), 반올림). 승패가 하나도 없으면 null.
 * 0으로 그려야 하는 자리(통계 집계·차트)는 `?? 0`으로 받는다.
 */
export function winRateOf(wins: number, losses: number): number | null {
    const decisive = wins + losses
    return decisive === 0 ? null : Math.round((wins / decisive) * 100)
}

export const EMPTY_WIN_LOSS: WinLoss = { wins: 0, losses: 0, draws: 0, total: 0, winRate: 0 }

/** 여러 벌을 더해 「전체」 한 벌로 — 승률은 더한 뒤 다시 계산한다 */
export function combineWinLoss(...parts: WinLoss[]): WinLoss {
    const sum = (pick: (p: WinLoss) => number) => parts.reduce((n, p) => n + pick(p), 0)
    const wins = sum((p) => p.wins)
    const losses = sum((p) => p.losses)
    return { wins, losses, draws: sum((p) => p.draws), total: sum((p) => p.total), winRate: winRateOf(wins, losses) ?? 0 }
}

// ── 코트 통계 타입 ──────────────────────
export type CourtStat = { matches: number; wins: number; losses: number; draws: number }

export type DoublesCourtStats = { ad: CourtStat; deuce: CourtStat }
