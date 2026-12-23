import { buildLineup } from '@/lib/games/lineup'

import { bracketGameCount, engineType, playersBySide, seatSize, toEnginePlayers } from './players'
import { chunkGames, gamePlayers, toBracketGame, withResting } from './rounds'
import { BRACKET_MAX_GAMES, type BracketGame, type BracketResult, type BracketSetup } from './types'

/**
 * 조별 대진의 코트 나누기(순수).
 *   1. 대진을 만들 수 있는 조(한 게임의 인원 이상)마다 **1면**
 *   2. 남는 면은 **인원이 많은 조부터**(면당 인원이 가장 많은 조에 한 면씩) — 그 조가 한 번에 돌릴 수 있는 면까지만
 *   3. 면이 조 수보다 적으면 조들이 **라운드를 번갈아** 쓴다(`alternate`)
 * 3면 · A조 8명 · B조 4명(복식) = A 2면 · B 1면. 3면 · 6명 · 6명 = 1면씩, 1면은 남는다(`unused`).
 */
export function allocateCourts(sizes: readonly number[], courts: number, seats: number): { alloc: number[]; alternate: boolean; unused: number } {
    const caps = sizes.map((n) => Math.floor(n / seats))
    const alloc: number[] = caps.map((cap) => (cap > 0 ? 1 : 0))
    const active = alloc.reduce((sum, n) => sum + n, 0)
    if (active === 0) return { alloc, alternate: false, unused: courts }
    if (courts < active) return { alloc, alternate: true, unused: 0 }
    let left = courts - active
    while (left > 0) {
        let pick = -1
        sizes.forEach((n, i) => {
            if (alloc[i] === 0 || alloc[i] >= caps[i]) return
            if (pick === -1 || n / alloc[i] > sizes[pick] / alloc[pick]) pick = i
        })
        if (pick === -1) break
        alloc[pick] += 1
        left -= 1
    }
    return { alloc, alternate: false, unused: left }
}

type SideGames = { side: number; games: BracketGame[][] }

/** 조마다 제 코트에서 함께 친다 — 라운드 r = 조들의 r번째 라운드를 이은 것. 코트 번호는 조 순서대로 이어 붙는다 */
function inParallel(sides: readonly SideGames[]): BracketGame[][] {
    const length = Math.max(0, ...sides.map((s) => s.games.length))
    return Array.from({ length }, (_, r) => sides.flatMap((s) => s.games[r] ?? []))
}

/**
 * 면이 모자라 조들이 번갈아 쓴다 — 조 순서로 한 게임씩 꺼내 라운드에 채운다.
 * 같은 라운드에 넣는 것은 면이 남고 **이미 선 사람과 겹치지 않을 때**뿐이다(한 라운드에 한 사람은 한 코트).
 */
function takeTurns(sides: readonly SideGames[], courts: number): BracketGame[][] {
    const queues = sides.map((s) => s.games.flat())
    const order: BracketGame[] = []
    for (let i = 0; queues.some((q) => i < q.length); i += 1) {
        for (const queue of queues) if (i < queue.length) order.push(queue[i])
    }
    const rounds: BracketGame[][] = []
    for (const game of order) {
        const last = rounds[rounds.length - 1]
        const busy = new Set(last?.flatMap(gamePlayers) ?? [])
        if (last && last.length < courts && !gamePlayers(game).some((id) => busy.has(id))) last.push({ ...game, court: last.length + 1 })
        else rounds.push([{ ...game, court: 1 }])
    }
    return rounds
}

/** 조별 — 조 안에서만 대진을 만든다(조가 섞인 게임은 없다). 조 안의 기준은 `basis`(NTRP 균형 · 무작위) */
export function buildGroupBracket(setup: BracketSetup): BracketResult {
    const warnings: string[] = []
    const type = engineType(setup.event)
    const lists = playersBySide(setup.players, setup.sideNames.length)
    const { alloc, alternate, unused } = allocateCourts(lists.map((l) => l.length), setup.courts, seatSize(setup.event))
    const active = lists.map((_, side) => side).filter((side) => alloc[side] > 0)

    // 조마다의 게임 수 — 합이 상한을 넘으면 비율대로 줄인다
    let counts = lists.map((list, side) => (alloc[side] > 0 ? bracketGameCount(list.length, setup.perPlayer, setup.event) : 0))
    const total = counts.reduce((sum, n) => sum + n, 0)
    if (total > BRACKET_MAX_GAMES) {
        counts = counts.map((n) => (n > 0 ? Math.max(1, Math.floor((n * BRACKET_MAX_GAMES) / total)) : 0))
        warnings.push(`한 번에 만들 수 있는 게임은 ${BRACKET_MAX_GAMES}개까지입니다.`)
    }

    let offset = 0
    const built: SideGames[] = active.map((side) => {
        const lineup = buildLineup(toEnginePlayers(lists[side], setup.event, setup.basis), {
            matchType: type, games: counts[side], seed: setup.seed * 31 + side, courts: alloc[side], maxGames: BRACKET_MAX_GAMES,
        })
        for (const warning of lineup.warnings) warnings.push(`「${setup.sideNames[side]}」 ${warning}`)
        const games = alternate
            ? lineup.games.map((g) => [toBracketGame(g, 1, side)])
            : chunkGames(lineup.games, alloc[side], { side, courtOffset: offset })
        offset += alloc[side]
        return { side, games }
    })
    if (!alternate && unused > 0) warnings.push(`참가자 구성상 ${setup.courts - unused}면만 씁니다.`)

    const participants = active.flatMap((side) => lists[side].map((p) => p.id))
    return { rounds: withResting(alternate ? takeTurns(built, setup.courts) : inParallel(built), participants), warnings }
}
