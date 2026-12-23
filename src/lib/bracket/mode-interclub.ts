import { fairnessTier, mulberry32, shuffled } from '@/lib/games/lineup'
import { combinations, createLineupState, pairKey, teamDiff, type LineupPlayer, type LineupState } from '@/lib/games/lineup-core'
import { createSideState, orientPair } from '@/lib/games/lineup-sides'

import { bracketGameCount, engineType, playersBySide, teamSize, toEnginePlayers } from './players'
import { chunkGames, withResting } from './rounds'
import type { BracketEvent, BracketResult, BracketSetup } from './types'

/** 성별 구성이 어긋난 값의 무게 — 엔진과 같다(「가능하면 맞추되 사람을 빼지는 않는다」) */
const GENDER_WEIGHT = 1000
/** 한 팀에서 짝 후보로 보는 사람 수 — 8명이면 짝 28가지, 두 팀이면 784가지 */
const SHORTLIST = 8

const count = (map: Map<string, number>, key: string) => map.get(key) ?? 0

/** 혼복 짝이 1남 1녀에서 어긋난 정도 */
function mixedPenalty(team: LineupPlayer[]): number {
    const males = team.filter((p) => p.gender === 'male').length
    const females = team.filter((p) => p.gender === 'female').length
    return Math.abs(males - 1) + Math.abs(females - 1)
}

/**
 * 한 팀에서 이번 게임에 나설 수 있는 짝(단식은 한 명)들.
 * 덜 뛴 사람은 반드시 들어간다(`fairnessTier` — **팀 안의** 출전 편차 ≤ 1). 나머지는 같은 만큼 뛴 사람들 가운데 고른다.
 */
function candidates(pool: LineupPlayer[], state: LineupState, size: number): LineupPlayer[][] {
    const tier = fairnessTier(pool, state.playCount, size)
    const take = size - tier.mandatory.length
    if (take <= 0) return [tier.mandatory.slice(0, size)]
    return combinations(tier.optional.slice(0, SHORTLIST), take).map((combo) => [...tier.mandatory, ...combo])
}

/** 한 게임의 비용 — 같은 짝 · 같은 상대를 다시 만날수록(제곱) + 두 짝의 NTRP 합 차이 + 혼복의 성별 구성 */
function gameCost(a: LineupPlayer[], b: LineupPlayer[], state: LineupState, event: BracketEvent): number {
    let cost = teamDiff({ team1: a, team2: b })
    for (const team of [a, b]) {
        if (team.length === 2) cost += (count(state.partnerCount, pairKey(team[0].key, team[1].key)) + 1) ** 2
        if (event === 'mixed_doubles') cost += GENDER_WEIGHT * mixedPenalty(team)
    }
    for (const x of a) for (const y of b) cost += (count(state.opponentCount, pairKey(x.key, y.key)) + 1) ** 2
    return cost
}

function commit(a: LineupPlayer[], b: LineupPlayer[], state: LineupState): void {
    const bump = (map: Map<string, number>, key: string) => map.set(key, count(map, key) + 1)
    for (const p of [...a, ...b]) bump(state.playCount, p.key)
    for (const team of [a, b]) if (team.length === 2) bump(state.partnerCount, pairKey(team[0].key, team[1].key))
    for (const x of a) for (const y of b) bump(state.opponentCount, pairKey(x.key, y.key))
}

/**
 * 교류전 — **같은 팀끼리 한 편, 상대는 언제나 다른 팀**(team1 = 0번 팀 · team2 = 1번 팀). 같은 팀끼리 맞붙는 게임은 없다.
 * 엔진의 `splitTeams` · `commitLineup`은 모인 네 사람을 실력으로 다시 가르므로 쓰지 않고, 같은 재료(출전 계층 · 반복 벌점 · 포/백)로 따로 짠다.
 * 팀 인원이 다르면 사람이 적은 팀이 더 자주 선다 — 출전 편차 ≤ 1은 **팀 안에서** 지킨다.
 */
export function buildInterclubBracket(setup: BracketSetup): BracketResult {
    const warnings: string[] = []
    const size = teamSize(setup.event)
    const type = engineType(setup.event)
    const [teamA, teamB] = playersBySide(setup.players, 2).map((list) => toEnginePlayers(list, setup.event, setup.basis))
    const total = bracketGameCount(teamA.length + teamB.length, setup.perPlayer, setup.event)
    const courts = Math.max(1, Math.min(setup.courts, Math.floor(teamA.length / size), Math.floor(teamB.length / size)))
    if (courts < setup.courts) warnings.push(`두 팀의 인원으로는 한 번에 ${courts}면만 돌릴 수 있습니다.`)

    const state = createLineupState()
    const sides = createSideState()
    const rng = mulberry32(setup.seed)
    const used = new Set<string>()
    const games: { team1: LineupPlayer[]; team2: LineupPlayer[] }[] = []
    for (let i = 0; i < total; i += 1) {
        if (i % courts === 0) used.clear()
        const free = (team: LineupPlayer[]) => shuffled(team.filter((p) => !used.has(p.key)), rng)
        const pairsA = candidates(free(teamA), state, size)
        const pairsB = candidates(free(teamB), state, size)
        let best: [LineupPlayer[], LineupPlayer[]] | null = null
        let bestCost = Infinity
        for (const a of pairsA) {
            for (const b of pairsB) {
                const cost = gameCost(a, b, state, setup.event)
                if (cost < bestCost) [best, bestCost] = [[a, b], cost]
            }
        }
        if (!best) {
            warnings.push(`${i + 1}번째 게임부터는 팀 구성으로 대진을 만들 수 없어 멈췄습니다.`)
            break
        }
        commit(best[0], best[1], state)
        games.push({ team1: orientPair(best[0], type, sides), team2: orientPair(best[1], type, sides) })
        for (const p of [...best[0], ...best[1]]) used.add(p.key)
    }
    if (setup.event === 'mixed_doubles' && games.some((g) => mixedPenalty(g.team1) + mixedPenalty(g.team2) > 0)) {
        warnings.push('인원 구성상 일부 짝은 1남 1녀로 맞추지 못했습니다.')
    }
    return { rounds: withResting(chunkGames(games, courts), setup.players.filter((p) => p.side < 2).map((p) => p.id)), warnings }
}
