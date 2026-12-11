import type { PersonalMatch } from '@/types'

// ── 번들 구성 타입 ──────────────────────────────────────
// 관점 경기(게임 1건 = 스코어 하나 + winner) — `toPersonalMatches` 산출
export type BundleWithPersonal = { personalMatches: PersonalMatch[] }
export type BundleWithUserMap = { userMap: Map<string, { ntrp?: number }> }

// ── 공통 승패 타입 ──────────────────────────────────────
export type WinLoss = {
    wins: number
    losses: number
    draws: number
    total: number
    winRate: number   // decisive 기준 (draws 제외)
}

export function emptyWL(): WinLoss {
    return { wins: 0, losses: 0, draws: 0, total: 0, winRate: 0 }
}

export type Outcome = 'win' | 'loss' | 'draw'

const OUTCOME_OF = { me: 'win', opponent: 'loss', draw: 'draw' } as const

/** 관점 경기의 `winner`(나/상대) → 집계가 세는 말(승/패/무). 바꾸는 곳은 여기 하나다 */
export function outcomeOf(pm: Pick<PersonalMatch, 'winner'>): Outcome {
    return OUTCOME_OF[pm.winner]
}

export function addOutcome(wl: WinLoss, o: Outcome) {
    wl.total++
    if (o === 'win') wl.wins++
    else if (o === 'loss') wl.losses++
    else wl.draws++
}
