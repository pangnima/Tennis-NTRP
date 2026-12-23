import type { BracketPlayer } from './types'

/** 아무도 NTRP를 적지 않았을 때의 값 — 엔진(`toLineupPlayers`)과 같다 */
const FALLBACK_NTRP = 3

/** NTRP 높은 순 — 빈 값은 적은 사람들의 평균, 같은 값은 명단 순서(안정 정렬) */
function ranked(players: readonly BracketPlayer[]): BracketPlayer[] {
    const known = players.flatMap((p) => (p.ntrp === undefined ? [] : [p.ntrp]))
    const fallback = known.length > 0 ? known.reduce((sum, n) => sum + n, 0) / known.length : FALLBACK_NTRP
    return [...players].sort((a, b) => (b.ntrp ?? fallback) - (a.ntrp ?? fallback))
}

const apply = (players: readonly BracketPlayer[], sideOf: Map<string, number>): BracketPlayer[] =>
    players.map((p) => ({ ...p, side: sideOf.get(p.id) ?? p.side }))

/**
 * 조별의 [자동으로 나누기] — **NTRP 순으로 위 절반이 A조**(상급조 · 중급조). 홀수면 A조가 한 명 많다.
 * NTRP를 아무도 적지 않았으면 명단 순서대로 반이 된다(정렬이 순서를 지킨다). 명단의 순서는 바꾸지 않는다.
 */
export function splitByLevel(players: readonly BracketPlayer[]): BracketPlayer[] {
    const order = ranked(players)
    const upper = Math.ceil(order.length / 2)
    return apply(players, new Map(order.map((p, i) => [p.id, i < upper ? 0 : 1])))
}

/** 스네이크 — 0 1 1 0 0 1 1 0 …(`start`가 1이면 뒤집는다). 실력 순으로 세운 줄을 두 팀에 고르게 나눈다 */
function snake(order: readonly BracketPlayer[], start: 0 | 1): Map<string, number> {
    return new Map(order.map((p, i) => [p.id, (((i + 1) >> 1) % 2 === 0 ? 0 : 1) ^ start]))
}

/**
 * 교류전의 [자동으로 나누기] — **실력이 비슷한 두 팀**(청백전). NTRP 순으로 세워 스네이크로 나눈다.
 * `byGender`(혼복)면 남 · 여를 따로 나눠 두 팀의 남녀 수를 맞춘다 — 묶음마다 시작 팀을 골라 인원 차, 다음으로 NTRP 합의 차가 작은 쪽을 쓴다.
 */
export function splitBalanced(players: readonly BracketPlayer[], opts: { byGender?: boolean } = {}): BracketPlayer[] {
    const groups = opts.byGender
        ? [players.filter((p) => p.gender === 'male'), players.filter((p) => p.gender === 'female'), players.filter((p) => !p.gender)]
        : [players]
    const sideOf = new Map<string, number>()
    const totals = [{ n: 0, ntrp: 0 }, { n: 0, ntrp: 0 }]
    for (const group of groups) {
        const order = ranked(group)
        const tries = ([0, 1] as const).map((start) => {
            const picked = snake(order, start)
            const next = totals.map((t) => ({ ...t }))
            for (const p of order) {
                const side = picked.get(p.id) ?? 0
                next[side].n += 1
                next[side].ntrp += p.ntrp ?? FALLBACK_NTRP
            }
            return { picked, next, gap: Math.abs(next[0].n - next[1].n), skill: Math.abs(next[0].ntrp - next[1].ntrp) }
        })
        const best = tries[1].gap < tries[0].gap || (tries[1].gap === tries[0].gap && tries[1].skill < tries[0].skill) ? tries[1] : tries[0]
        for (const [id, side] of best.picked) sideOf.set(id, side)
        totals[0] = best.next[0]
        totals[1] = best.next[1]
    }
    return apply(players, sideOf)
}
