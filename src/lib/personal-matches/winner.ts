import type { PersonalMatchSetScore, PersonalMatchWinner } from '@/types'

// 스코어 하나의 승자 판정 (나 > 상대 = 승, 상대 > 나 = 패, 동점 = 무)
export function resolveSetWinner(set: PersonalMatchSetScore): PersonalMatchWinner {
    if (set.me > set.opp) return 'me'
    if (set.opp > set.me) return 'opponent'
    return 'draw'
}

export type SetTally = { wins: number; losses: number; draws: number }

/**
 * 세트(게임) 배열의 승/패/무 집계 — 세트 1개 = 게임 1개.
 * 월별 전적·그룹 헤더 배지·스코어 칩 배지가 공유하는 단일 집계 규칙. 다수결 종합 승자는 두지 않는다.
 */
export function tallySets(sets: PersonalMatchSetScore[]): SetTally {
    const t: SetTally = { wins: 0, losses: 0, draws: 0 }
    for (const s of sets) {
        const w = resolveSetWinner(s)
        if (w === 'me') t.wins++
        else if (w === 'opponent') t.losses++
        else t.draws++
    }
    return t
}
