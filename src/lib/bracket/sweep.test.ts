import { describe, expect, it } from 'vitest'

import { buildBracket } from './build'
import { blockOffsets, CARD_BODY, layoutCard } from './card-layout'
import { decodeShare, encodeShare } from './codec'
import { bracketShape, gamePlayers, summarizeBracket } from './rounds'
import { BRACKET_MAX_GAMES, BRACKET_MAX_PLAYERS, EMPTY_SETUP, EVENT_ORDER, MODE_ORDER, type BracketGender, type BracketPlayer, type BracketResult, type BracketSetup } from './types'

/**
 * 전 조합 훑기 — 방식 넷 × 종목 다섯 × 코트 1~4면 × 인원 × 1인당 게임 수.
 *
 * 화면에서 고를 수 있는 조합이면 어느 것이든 **깨지지 않아야** 한다: 예외 없음 · 한 라운드에 한 사람은 한 코트 · 48게임 상한 ·
 * 모르는 사람이 대진에 서지 않는다 · 같은 설정 = 같은 대진 · 링크로 보내면 같은 대진이 열린다 · 이미지의 장이 넘치지 않는다.
 * 만들 수 없는 조합은 빈 대진 + 까닭 한 줄이다(눌러도 아무 일이 없으면 고장으로 보인다).
 */
const NTRPS = [4.0, 3.5, 3.0, 2.5, 4.5, 2.0, 3.5, 3.0, 2.5, 4.0, undefined, 3.5, 2.0, 4.5, 3.0, undefined]
const GENDERS: (BracketGender | undefined)[] = ['male', 'female', 'male', 'female', 'female', 'male', undefined]
const COUNTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 16, 17, 24, 33, BRACKET_MAX_PLAYERS]
const PER_PLAYER = [1, 3, 4, 8]

const roster = (count: number): BracketPlayer[] =>
    Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `선수${i + 1}`, ntrp: NTRPS[i % NTRPS.length], gender: GENDERS[i % GENDERS.length], side: i % 2 }))

function* everySetup(): Generator<BracketSetup> {
    for (const mode of MODE_ORDER)
        for (const event of EVENT_ORDER)
            for (const courts of [1, 2, 3, 4])
                for (const count of COUNTS)
                    for (const perPlayer of PER_PLAYER) yield { ...EMPTY_SETUP, mode, event, courts, perPlayer, players: roster(count), seed: 3 }
}

const label = (s: BracketSetup) => `${s.mode} · ${s.event} · ${s.courts}면 · ${s.players.length}명 · 1인당 ${s.perPlayer}`
const gamesOf = (result: BracketResult) => result.rounds.flatMap((round) => round.games)

describe('전 조합 훑기 — 고를 수 있는 설정은 어느 것도 깨지지 않는다', () => {
    const cases = [...everySetup()].map((setup) => ({ setup, result: buildBracket(setup) }))

    it('만들지 못하면 까닭을 말하고, 만들었으면 게임이 있다', () => {
        for (const { setup, result } of cases) {
            if (result.rounds.length === 0) expect(result.warnings.length, label(setup)).toBeGreaterThan(0)
            else expect(gamesOf(result).length, label(setup)).toBeGreaterThan(0)
        }
    })

    it('한 라운드에 한 사람은 한 코트 — 쉬는 사람은 그 라운드에 뛰지 않는다', () => {
        for (const { setup, result } of cases) {
            for (const round of result.rounds) {
                const ids = round.games.flatMap(gamePlayers)
                expect(new Set(ids).size, label(setup)).toBe(ids.length)
                expect(round.resting.some((id) => ids.includes(id)), label(setup)).toBe(false)
                expect(round.games.length, label(setup)).toBeLessThanOrEqual(setup.courts)
            }
        }
    })

    it('게임은 48개를 넘지 않고, 명단에 없는 사람이 서지 않는다', () => {
        for (const { setup, result } of cases) {
            const known = new Set(setup.players.map((p) => p.id))
            const seats = setup.event === 'singles' ? 1 : 2
            expect(gamesOf(result).length, label(setup)).toBeLessThanOrEqual(BRACKET_MAX_GAMES)
            for (const game of gamesOf(result)) {
                expect(game.team1.length, label(setup)).toBe(seats)
                expect(game.team2.length, label(setup)).toBe(seats)
                expect(gamePlayers(game).every((id) => known.has(id)), label(setup)).toBe(true)
            }
        }
    })

    it('무작위 · NTRP 균형은 출전 편차가 1을 넘지 않는다', () => {
        for (const { setup, result } of cases) {
            if (setup.mode === 'group' || setup.mode === 'interclub' || result.rounds.length === 0) continue
            // 남복 · 여복 · 혼복도 성별로 사람을 빼지 않는다(화면 규칙 — 성별은 짝을 맞추는 선호일 뿐이다)
            const plays = Object.values(summarizeBracket(result).plays)
            expect(Math.max(...plays) - Math.min(...plays), label(setup)).toBeLessThanOrEqual(1)
        }
    })

    it('같은 설정은 같은 대진을 낸다', () => {
        for (const { setup, result } of cases.filter((_, i) => i % 7 === 0)) {
            expect(bracketShape(buildBracket(setup)), label(setup)).toBe(bracketShape(result))
        }
    })

    it('링크로 보낸 대진은 그대로 열린다', () => {
        for (const { setup, result } of cases.filter((_, i) => i % 5 === 0)) {
            if (result.rounds.length === 0) continue
            const opened = decodeShare(encodeShare(setup, result))
            expect(opened, label(setup)).not.toBeNull()
            expect(bracketShape(opened!.result), label(setup)).toBe(bracketShape(result))
            expect(opened!.setup.players.map((p) => p.name), label(setup)).toEqual(setup.players.map((p) => p.name))
        }
    })

    it('이미지의 장은 본문 높이를 넘지 않고, 모든 라운드가 한 번씩 실린다', () => {
        for (const { setup, result } of cases) {
            if (result.rounds.length === 0) continue
            const pages = layoutCard(result.rounds, (id) => id)
            expect(pages.reduce((sum, page) => sum + page.blocks.length, 0), label(setup)).toBe(result.rounds.length)
            for (const page of pages) {
                const offsets = blockOffsets(page)
                const last = page.blocks[page.blocks.length - 1]
                expect(offsets[offsets.length - 1] + last.height, label(setup)).toBeLessThanOrEqual(CARD_BODY)
            }
        }
    })
})

describe('가장 큰 명단도 치는 동안 버벅이지 않는다', () => {
    it('40명 · 4면 · 1인당 8게임(48게임 상한)을 짜는 데 0.3초를 넘지 않는다', () => {
        const setup: BracketSetup = { ...EMPTY_SETUP, mode: 'ntrp', courts: 4, perPlayer: 8, players: roster(BRACKET_MAX_PLAYERS) }
        buildBracket(setup)
        const started = performance.now()
        for (let i = 0; i < 5; i += 1) buildBracket({ ...setup, seed: i + 1 })
        expect((performance.now() - started) / 5).toBeLessThan(300)
    })
})
