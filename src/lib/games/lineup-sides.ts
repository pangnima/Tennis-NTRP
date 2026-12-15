// 자동 대진표의 포/백 — 순수 규칙. **팀 배열의 순서가 곧 자리다**: `[포(듀스), 백(애드)]`
// (`board.ts` `applyLineup`이 `[...team1, ...team2]`를 slot 순서로 쓰고, 예정 게임은 slot 순서 그대로 저장된다).
// 누구와 붙일지(`lineup-core`의 비용)는 건드리지 않는다 — 정해진 짝의 자리만 정한다(12-15 피드백 · 오너 결정).

import type { MatchType } from '@/types'

import { pairKey, teamDiff, type LineupPlayer, type LineupTeams } from './lineup-core'

/** 자리 기록 — 사람마다 포에 선 횟수, 짝마다 지난번 포였던 사람 */
export type SideState = { foreCount: Map<string, number>; lastFore: Map<string, string> }

export function createSideState(): SideState {
    return { foreCount: new Map(), lastFore: new Map() }
}

const isMixedPair = (a: LineupPlayer, b: LineupPlayer) =>
    (a.gender === 'male' && b.gender === 'female') || (a.gender === 'female' && b.gender === 'male')

/**
 * 복식 팀 하나의 자리 — `[포, 백]`.
 *   1. **같은 짝이 다시 만나면 지난번과 반대 자리**
 *   2. 처음 만난 짝: 혼복 1남 1녀면 **여자 포**, 그 밖에는 지금까지 포를 덜 선 사람이 포(같으면 지금 순서)
 */
export function orientPair(pair: LineupPlayer[], type: MatchType, sides: SideState): LineupPlayer[] {
    if (pair.length !== 2) return pair
    const [a, b] = pair
    const key = pairKey(a.key, b.key)
    const last = sides.lastFore.get(key)
    const fores = (p: LineupPlayer) => sides.foreCount.get(p.key) ?? 0
    const fore = last
        ? (last === a.key ? b : a)
        : type === 'mixed_doubles' && isMixedPair(a, b)
            ? (a.gender === 'female' ? a : b)
            : (fores(b) < fores(a) ? b : a)
    sides.lastFore.set(key, fore.key)
    sides.foreCount.set(fore.key, fores(fore) + 1)
    return fore === a ? [a, b] : [b, a]
}

export function orientTeams(teams: LineupTeams, type: MatchType, sides: SideState): LineupTeams {
    return { team1: orientPair(teams.team1, type, sides), team2: orientPair(teams.team2, type, sides) }
}

/** 혼복 4명(남 2·여 2) — 같은 짝으로 두 게임씩 도는 전용 순서(`mixedFourGames`)의 조건 */
export function isMixedFour(players: LineupPlayer[], type: MatchType): boolean {
    return type === 'mixed_doubles' && players.length === 4
        && players.filter((p) => p.gender === 'male').length === 2
        && players.filter((p) => p.gender === 'female').length === 2
}

/**
 * 혼복 4명 전용 순서(오너 결정 12-15) — **같은 짝으로 두 게임**(첫 게임 여자 포 → 둘째 게임 남자 포)을 친 뒤 짝을 바꾼다:
 * `A(여 포) → A(남 포) → B(여 포) → B(남 포) → A …`. A = 팀 NTRP 차가 작은 조합(「실력 균형」 — 같으면 앞의 것).
 * 4명이 매 게임 다 뛰어 출전 편차가 없다. 시드와 무관하다 — 조합이 둘뿐이고 순서가 정해져 있다.
 */
export function mixedFourGames(players: LineupPlayer[], total: number): LineupTeams[] {
    const [m0, m1] = players.filter((p) => p.gender === 'male')
    const [w0, w1] = players.filter((p) => p.gender === 'female')
    // 조합 하나 = [팀 1, 팀 2], 팀 = [남, 여]
    type Pairing = [[LineupPlayer, LineupPlayer], [LineupPlayer, LineupPlayer]]
    const x: Pairing = [[m0, w0], [m1, w1]]
    const y: Pairing = [[m0, w1], [m1, w0]]
    const diff = ([t1, t2]: Pairing) => teamDiff({ team1: t1, team2: t2 })
    const [first, second] = diff(y) < diff(x) ? [y, x] : [x, y]
    return Array.from({ length: total }, (_, i) => {
        const [t1, t2] = Math.floor(i / 2) % 2 === 0 ? first : second
        // 짝 안의 자리 — 그 짝의 첫 게임(짝수 번째) = 여자 포, 둘째 게임 = 남자 포
        const seat = ([male, female]: [LineupPlayer, LineupPlayer]) => (i % 2 === 0 ? [female, male] : [male, female])
        return { team1: seat(t1), team2: seat(t2) }
    })
}
