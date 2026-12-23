import { describe, expect, it } from 'vitest'

import { buildLineup, toLineupPlayers } from '@/lib/games/lineup'

import { buildBracket, rerollSeed } from './build'
import { allocateCourts } from './mode-group'
import { bracketGameCount } from './players'
import { bracketShape, gamePlayers, summarizeBracket } from './rounds'
import { BRACKET_MAX_GAMES, EMPTY_SETUP, type BracketGender, type BracketPlayer, type BracketResult, type BracketSetup } from './types'

const NTRPS = [4.0, 3.5, 3.0, 2.5, 4.5, 2.0, 3.5, 3.0, 2.5, 4.0, 3.0, 3.5, 2.0, 4.5, 3.0, 2.5]
const roster = (count: number, over: (i: number) => Partial<BracketPlayer> = () => ({})): BracketPlayer[] =>
    Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `선수${i + 1}`, ntrp: NTRPS[i % NTRPS.length], side: 0, ...over(i) }))
const setup = (over: Partial<BracketSetup>): BracketSetup => ({ ...EMPTY_SETUP, ...over })
const games = (result: BracketResult) => result.rounds.flatMap((round) => round.games)
const spread = (values: number[]) => Math.max(...values) - Math.min(...values)
const playsOf = (result: BracketResult, ids: string[]) => ids.map((id) => summarizeBracket(result).plays[id] ?? 0)

/** 한 라운드에 한 사람은 한 코트 — 모든 방식의 공통 약속 */
function expectOneCourtPerRound(result: BracketResult) {
    for (const round of result.rounds) {
        const ids = round.games.flatMap(gamePlayers)
        expect(new Set(ids).size).toBe(ids.length)
    }
}

describe('무작위 — 실력과 상관없이 골고루', () => {
    const base = setup({ mode: 'random', players: roster(7), courts: 1, perPlayer: 4 })

    it('출전 편차가 1을 넘지 않고, 요청한 게임 수만큼 만든다', () => {
        const result = buildBracket(base)
        expect(games(result)).toHaveLength(bracketGameCount(7, 4, 'doubles'))
        expect(spread(playsOf(result, base.players.map((p) => p.id)))).toBeLessThanOrEqual(1)
    })

    it('같은 시드는 같은 대진, 시드를 바꾸면 달라진다', () => {
        expect(bracketShape(buildBracket(base))).toBe(bracketShape(buildBracket({ ...base })))
        const shapes = new Set([1, 2, 3, 4, 5].map((seed) => bracketShape(buildBracket({ ...base, seed }))))
        expect(shapes.size).toBeGreaterThan(1)
    })

    it('NTRP는 결과에 영향이 없다 — 값을 바꿔도 같은 대진', () => {
        const other = { ...base, players: base.players.map((p, i) => ({ ...p, ntrp: 1 + (i % 6) })) }
        expect(bracketShape(buildBracket(other))).toBe(bracketShape(buildBracket(base)))
        const blank = { ...base, players: base.players.map((p) => ({ ...p, ntrp: undefined })) }
        expect(bracketShape(buildBracket(blank))).toBe(bracketShape(buildBracket(base)))
    })

    it('다시 만난 짝은 지난번과 반대 자리(포/백)에 선다', () => {
        const result = buildBracket(setup({ mode: 'random', players: roster(6), perPlayer: 8 }))
        const lastFore = new Map<string, string>()
        let repeats = 0
        for (const game of games(result)) {
            for (const team of [game.team1, game.team2]) {
                const key = [...team].sort().join('|')
                const before = lastFore.get(key)
                if (before) {
                    repeats += 1
                    expect(team[0]).not.toBe(before)
                }
                lastFore.set(key, team[0])
            }
        }
        expect(repeats).toBeGreaterThan(0)
    })

    it('여러 면 — 한 라운드에 한 사람은 한 코트, 쉬는 사람은 그 라운드에 없는 전원', () => {
        const result = buildBracket(setup({ mode: 'random', players: roster(10), courts: 2, perPlayer: 4 }))
        expectOneCourtPerRound(result)
        expect(result.rounds[0].games.map((g) => g.court)).toEqual([1, 2])
        for (const round of result.rounds) expect(round.games.flatMap(gamePlayers).length + round.resting.length).toBe(10)
    })

    it('「복식」은 성별을 묻지 않는다 — 성별이 섞이거나 비어도 경고가 없다', () => {
        const mixed = roster(8, (i) => ({ gender: (['male', 'female', undefined] as const)[i % 3] }))
        expect(buildBracket(setup({ mode: 'random', event: 'doubles', players: mixed })).warnings).toEqual([])
        expect(buildBracket(setup({ mode: 'random', event: 'men_doubles', players: mixed })).warnings).toEqual([])
        expect(buildBracket(setup({ mode: 'random', event: 'women_doubles', players: mixed })).warnings).toEqual([])
    })

    it('단식은 1대1', () => {
        const result = buildBracket(setup({ mode: 'random', event: 'singles', players: roster(5), perPlayer: 2 }))
        expect(games(result)).toHaveLength(5)
        for (const game of games(result)) expect([game.team1.length, game.team2.length]).toEqual([1, 1])
    })
})

describe('NTRP 균형 — 매칭 보드와 같은 엔진', () => {
    const players = roster(8)
    const base = setup({ mode: 'ntrp', players, courts: 2, perPlayer: 4, seed: 3 })

    it('같은 입력의 buildLineup 결과와 같다', () => {
        const engine = buildLineup(
            toLineupPlayers(players.map((p) => ({ key: p.id, name: p.name, ntrp: p.ntrp, gender: 'male' as const, isMember: true }))),
            { matchType: 'men_doubles', games: 8, seed: 3, courts: 2, maxGames: BRACKET_MAX_GAMES },
        )
        expect(games(buildBracket(base)).map((g) => [g.team1, g.team2])).toEqual(engine.games.map((g) => [g.team1.map((p) => p.key), g.team2.map((p) => p.key)]))
    })

    it('고정 입력 = 고정 대진 — 엔진을 고치면 이 값이 바뀐다(받아 둔 이미지와 화면이 달라진다는 뜻이다)', () => {
        expect(bracketShape(buildBracket(base))).toMatchInlineSnapshot(`"1:p8+p2vp3+p7,2:p5+p6vp4+p1;1:p6+p1vp8+p3,2:p7+p2vp4+p5;1:p7+p4vp1+p3,2:p2+p5vp6+p8;1:p2+p4vp1+p8,2:p3+p6vp5+p7"`)
    })

    it('20게임을 넘겨 만든다 — 16명 · 4면 · 1인당 6게임 = 24게임', () => {
        const result = buildBracket(setup({ mode: 'ntrp', players: roster(16), courts: 4, perPlayer: 6 }))
        expect(games(result)).toHaveLength(24)
        expect(result.rounds).toHaveLength(6)
        expectOneCourtPerRound(result)
        expect(spread(playsOf(result, roster(16).map((p) => p.id)))).toBeLessThanOrEqual(1)
    })

    it('혼복은 성별이 맞으면 팀마다 1남 1녀, 성별이 비면 알린다', () => {
        const gender = (i: number): BracketGender => (i % 2 === 0 ? 'male' : 'female')
        const six = roster(6, (i) => ({ gender: gender(i) }))
        const byId = new Map(six.map((p) => [p.id, p.gender]))
        const result = buildBracket(setup({ mode: 'ntrp', event: 'mixed_doubles', players: six, perPlayer: 4 }))
        for (const game of games(result)) {
            for (const team of [game.team1, game.team2]) expect(team.map((id) => byId.get(id)).sort()).toEqual(['female', 'male'])
        }
        const blank = buildBracket(setup({ mode: 'ntrp', event: 'mixed_doubles', players: roster(6) }))
        expect(blank.warnings.join(' ')).toContain('성별이 빈 6명')
    })

    it('NTRP를 적은 사람이 없으면 무작위와 같다고 알린다', () => {
        const result = buildBracket(setup({ mode: 'ntrp', players: roster(4, () => ({ ntrp: undefined })) }))
        expect(result.warnings).toContain('NTRP를 적은 사람이 없어 무작위와 같은 대진이 됩니다.')
    })
})

describe('만들 수 없으면 까닭을 말한다', () => {
    it('인원이 모자라면 rounds가 비고 한 줄로 알린다', () => {
        const result = buildBracket(setup({ players: roster(3) }))
        expect(result.rounds).toEqual([])
        expect(result.warnings).toEqual(['복식 대진에는 4명 이상 필요합니다(지금 3명).'])
        expect(buildBracket(setup({ event: 'singles', players: roster(1) })).warnings[0]).toContain('단식 대진에는 2명 이상')
        expect(buildBracket(setup({ players: [] })).rounds).toEqual([])
    })
})

describe('조별 — 조 안에서만', () => {
    const two = (a: number, b: number) => roster(a + b, (i) => ({ side: i < a ? 0 : 1 }))
    const sideOf = (players: BracketPlayer[]) => new Map(players.map((p) => [p.id, p.side]))

    it('조가 섞인 게임은 없다', () => {
        const players = two(6, 5)
        const result = buildBracket(setup({ mode: 'group', players, courts: 2, perPlayer: 4 }))
        const side = sideOf(players)
        expect(games(result).length).toBeGreaterThan(0)
        for (const game of games(result)) expect(new Set(gamePlayers(game).map((id) => side.get(id)))).toEqual(new Set([game.side]))
        expectOneCourtPerRound(result)
    })

    it('코트 나누기 — 조마다 1면, 남는 면은 인원이 많은 조부터, 조가 쓸 수 있는 면까지만', () => {
        expect(allocateCourts([4, 4], 2, 4)).toEqual({ alloc: [1, 1], alternate: false, unused: 0 })
        expect(allocateCourts([8, 4], 3, 4)).toEqual({ alloc: [2, 1], alternate: false, unused: 0 })
        expect(allocateCourts([8, 8], 4, 4)).toEqual({ alloc: [2, 2], alternate: false, unused: 0 })
        expect(allocateCourts([12, 4], 4, 4)).toEqual({ alloc: [3, 1], alternate: false, unused: 0 })
        expect(allocateCourts([6, 6], 3, 4)).toEqual({ alloc: [1, 1], alternate: false, unused: 1 })
        expect(allocateCourts([8, 3], 2, 4)).toEqual({ alloc: [2, 0], alternate: false, unused: 0 })
        expect(allocateCourts([4, 4], 1, 4)).toEqual({ alloc: [1, 1], alternate: true, unused: 0 })
        expect(allocateCourts([2, 3], 2, 4)).toEqual({ alloc: [0, 0], alternate: false, unused: 2 })
    })

    it('2면이면 조마다 제 코트 — A조 1코트 · B조 2코트', () => {
        const result = buildBracket(setup({ mode: 'group', players: two(4, 4), courts: 2, perPlayer: 3 }))
        expect(result.rounds).toHaveLength(3)
        for (const round of result.rounds) expect(round.games.map((g) => [g.court, g.side])).toEqual([[1, 0], [2, 1]])
    })

    it('1면이면 조가 라운드를 번갈아 쓴다', () => {
        const result = buildBracket(setup({ mode: 'group', players: two(4, 4), courts: 1, perPlayer: 2 }))
        expect(result.rounds.map((round) => round.games.map((g) => g.side))).toEqual([[0], [1], [0], [1]])
        expect(result.rounds.every((round) => round.games[0].court === 1 && round.resting.length === 4)).toBe(true)
    })

    it('조 안에서 출전 편차 ≤ 1', () => {
        const players = two(6, 5)
        const result = buildBracket(setup({ mode: 'group', players, courts: 2, perPlayer: 4, basis: 'random' }))
        for (const side of [0, 1]) expect(spread(playsOf(result, players.filter((p) => p.side === side).map((p) => p.id)))).toBeLessThanOrEqual(1)
    })

    it('인원이 모자란 조는 빠지고 알린다 — 다른 조의 대진은 만든다', () => {
        const players = two(5, 2)
        const result = buildBracket(setup({ mode: 'group', players, perPlayer: 3 }))
        expect(games(result).every((g) => g.side === 0)).toBe(true)
        expect(result.warnings.join(' ')).toContain('「B조」 — 4명이 안 돼 대진에서 빠집니다(지금 2명).')
        expect(result.rounds[0].resting).toHaveLength(1) // 빠진 조는 쉬는 사람으로 세지 않는다
        expect(buildBracket(setup({ mode: 'group', players: two(3, 2) })).rounds).toEqual([])
    })
})

describe('교류전 — 같은 팀이 한 편, 상대는 언제나 다른 팀', () => {
    const teams = (a: number, b: number, over: (i: number) => Partial<BracketPlayer> = () => ({})) =>
        roster(a + b, (i) => ({ side: i < a ? 0 : 1, ...over(i) }))
    const check = (players: BracketPlayer[], result: BracketResult) => {
        const side = new Map(players.map((p) => [p.id, p.side]))
        for (const game of games(result)) {
            expect(game.team1.every((id) => side.get(id) === 0)).toBe(true)
            expect(game.team2.every((id) => side.get(id) === 1)).toBe(true)
        }
    }

    it('복식 — 같은 팀끼리 상대하는 게임이 없다(팀 A 짝 vs 팀 B 짝)', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            const players = teams(6, 8)
            const result = buildBracket(setup({ mode: 'interclub', players, courts: 2, perPlayer: 4, seed, sideNames: ['A팀', 'B팀'] }))
            expect(games(result)).toHaveLength(14)
            check(players, result)
            expectOneCourtPerRound(result)
        }
    })

    it('단식 — 팀 A 선수 vs 팀 B 선수', () => {
        const players = teams(3, 4)
        const result = buildBracket(setup({ mode: 'interclub', event: 'singles', players, courts: 2, perPlayer: 2 }))
        expect(games(result)).toHaveLength(7)
        check(players, result)
        for (const game of games(result)) expect([game.team1.length, game.team2.length]).toEqual([1, 1])
    })

    it('팀 안에서 출전 편차 ≤ 1 — 인원이 다른 팀도, 기준이 무작위여도', () => {
        for (const basis of ['ntrp', 'random'] as const) {
            for (const [a, b, courts] of [[6, 8, 2], [5, 5, 1], [4, 9, 2], [7, 7, 3]]) {
                const players = teams(a, b)
                const result = buildBracket(setup({ mode: 'interclub', players, courts, perPlayer: 4, basis }))
                for (const side of [0, 1]) {
                    expect(spread(playsOf(result, players.filter((p) => p.side === side).map((p) => p.id))), `${basis} ${a}:${b}`).toBeLessThanOrEqual(1)
                }
            }
        }
    })

    it('혼복 — 팀마다 남녀가 맞으면 짝은 1남 1녀', () => {
        const players = teams(6, 6, (i) => ({ gender: i % 2 === 0 ? 'male' : 'female' }))
        const gender = new Map(players.map((p) => [p.id, p.gender]))
        const result = buildBracket(setup({ mode: 'interclub', event: 'mixed_doubles', players, courts: 2, perPlayer: 4 }))
        for (const game of games(result)) {
            for (const team of [game.team1, game.team2]) expect(team.map((id) => gender.get(id)).sort()).toEqual(['female', 'male'])
        }
        expect(result.warnings).toEqual([])
    })

    it('같은 시드는 같은 대진, 시드를 바꾸면 달라진다', () => {
        const base = setup({ mode: 'interclub', players: teams(6, 6), courts: 2, perPlayer: 4 })
        expect(bracketShape(buildBracket(base))).toBe(bracketShape(buildBracket({ ...base })))
        expect(new Set([1, 2, 3, 4].map((seed) => bracketShape(buildBracket({ ...base, seed })))).size).toBeGreaterThan(1)
    })

    it('한 팀이라도 모자라면 만들지 않고, 인원으로 돌릴 수 있는 면만 쓴다', () => {
        const short = buildBracket(setup({ mode: 'interclub', players: teams(4, 1), sideNames: ['강서', '양천'] }))
        expect(short.rounds).toEqual([])
        expect(short.warnings).toEqual(['「양천」에 2명 이상 필요합니다(지금 1명).'])
        const narrow = buildBracket(setup({ mode: 'interclub', players: teams(8, 2), courts: 3 }))
        expect(narrow.rounds.every((round) => round.games.length === 1)).toBe(true)
        expect(narrow.warnings).toContain('두 팀의 인원으로는 한 번에 1면만 돌릴 수 있습니다.')
    })
})

describe('[다시 뽑기] — 실제로 다른 대진이 나오는 시드를 찾는다', () => {
    it('바뀌면 그 시드, 바뀔 수 없으면 changed = false', () => {
        const base = setup({ mode: 'random', players: roster(8), seed: 1 })
        const next = rerollSeed(base)
        expect(next.changed).toBe(true)
        expect(bracketShape(buildBracket({ ...base, seed: next.seed }))).not.toBe(bracketShape(buildBracket(base)))
        // 혼복 4명(남 2 · 여 2)은 짝이 둘뿐이라 시드와 무관하다
        const four = roster(4, (i) => ({ gender: i < 2 ? 'male' : 'female' }))
        expect(rerollSeed(setup({ mode: 'ntrp', event: 'mixed_doubles', players: four }))).toEqual({ seed: 2, changed: false })
    })
})

describe('교류전 — 두 팀의 인원이 크게 다르면 말한다(12-24)', () => {
    const interclub = (a: number, b: number) => setup({ mode: 'interclub', basis: 'random', players: roster(a + b, (i) => ({ side: i < a ? 0 : 1 })) })
    const uneven = (result: BracketResult) => result.warnings.filter((line) => line.includes('인원이 달라'))

    it('2명 대 10명 — 적은 팀이 더 많이 뛴다고 알린다', () => {
        expect(uneven(buildBracket(interclub(2, 10)))).toEqual(['두 팀의 인원이 달라(2명 · 10명) 인원이 적은 팀이 더 많이 뜁니다. 팀마다의 게임 수는 위의 줄에서 확인해 주세요.'])
    })

    it('비슷하면(5 대 7) · 한 팀이 모자라면(1 대 6) 말하지 않는다 — 모자란 까닭은 따로 선다', () => {
        expect(uneven(buildBracket(interclub(5, 7)))).toEqual([])
        expect(uneven(buildBracket(interclub(1, 6)))).toEqual([])
        expect(uneven(buildBracket(setup({ players: roster(12, (i) => ({ side: i < 2 ? 0 : 1 })) })))).toEqual([])
    })
})
