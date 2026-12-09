import { describe, expect, it } from 'vitest'
import { formatRecord, formatScore, formatTally } from './outcome'

describe('formatRecord', () => {
    it('무가 없으면 승패만', () => {
        expect(formatRecord(3, 1)).toBe('3승 1패')
    })

    it('승·패는 0도 적는다', () => {
        expect(formatRecord(0, 3)).toBe('0승 3패')
        expect(formatRecord(2, 0)).toBe('2승 0패')
    })

    it('무가 있으면 뒤에 붙인다', () => {
        expect(formatRecord(3, 1, 1)).toBe('3승 1패 1무')
    })
})

describe('formatTally — 게임 수 + 전적', () => {
    it('「4게임 3승 1패」', () => {
        expect(formatTally({ games: 4, wins: 3, losses: 1, draws: 0 })).toBe('4게임 3승 1패')
    })

    it('0승도 적는다', () => {
        expect(formatTally({ games: 3, wins: 0, losses: 3, draws: 0 })).toBe('3게임 0승 3패')
    })

    it('한 게임', () => {
        expect(formatTally({ games: 1, wins: 1, losses: 0, draws: 0 })).toBe('1게임 1승 0패')
    })

    it('무승부는 있을 때만 뒤에', () => {
        expect(formatTally({ games: 5, wins: 2, losses: 2, draws: 1 })).toBe('5게임 2승 2패 1무')
    })
})

describe('formatScore', () => {
    it('「6:4」', () => {
        expect(formatScore(6, 4)).toBe('6:4')
        expect(formatScore(7, 6)).toBe('7:6')
    })
})
