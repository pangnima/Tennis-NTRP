import { describe, expect, it } from 'vitest'
import type { PersonalMatch, PersonalMatchWinner } from '@/types'
import { aggregateRecentForm } from './form'

// 게임 하나 — 정렬에 쓰는 네 칸(id · playedAt · playedTime · createdAt)을 모두 세운다.
// `createdAt`(저장 순서)은 DB의 clock_timestamp처럼 게임마다 다르게 둔다.
function game(
    id: string,
    playedAt: string,
    winner: PersonalMatchWinner,
    extra: { playedTime?: string; createdAt?: string } = {},
): PersonalMatch {
    return {
        id,
        opponentName: '상대',
        playedAt,
        playedTime: extra.playedTime,
        matchType: 'singles',
        setScores: [{ me: 6, opp: 4 }],
        winner,
        createdAt: extra.createdAt ?? `${playedAt}T00:00:00Z`,
    }
}

const form = (personalMatches: PersonalMatch[], n = 10) => aggregateRecentForm({ personalMatches }, n)

describe('aggregateRecentForm — 같은 날 경기의 순서', () => {
    it('같은 날 09시 무 → 11시 패: 오른쪽이 패, 연속은 패 1 (id가 뒤집혀 있어도)', () => {
        // id는 랜덤 UUID라 순서를 말하지 못한다 — 예전에는 날짜가 같으면 id 내림차순이라
        // 이 두 게임이 뒤집혀 last10이 [패, 무]·연속이 「무 1」로 나왔다
        const r = form([
            game('z-draw', '2026-06-10', 'draw', { playedTime: '09:00', createdAt: '2026-06-10T09:00:01Z' }),
            game('a-loss', '2026-06-10', 'opponent', { playedTime: '11:00', createdAt: '2026-06-10T11:00:01Z' }),
        ])
        expect(r.last10).toEqual(['D', 'L'])
        expect(r.currentStreak).toEqual({ type: 'L', length: 1 })
    })

    it('시각이 없으면 저장 순서(createdAt)로 가른다 — 같은 날 무 → 패', () => {
        const r = form([
            game('z-draw', '2026-06-10', 'draw', { createdAt: '2026-06-10T09:00:01Z' }),
            game('a-loss', '2026-06-10', 'opponent', { createdAt: '2026-06-10T11:00:01Z' }),
        ])
        expect(r.last10).toEqual(['D', 'L'])
        expect(r.currentStreak).toEqual({ type: 'L', length: 1 })
    })

    it('시각이 있는 게임과 없는 게임이 섞이면 시각 없는 쪽이 그날 이른 경기', () => {
        const r = form([
            game('m-loss', '2026-06-10', 'opponent', { playedTime: '20:00', createdAt: '2026-06-10T20:00:01Z' }),
            game('m-draw', '2026-06-10', 'draw', { createdAt: '2026-12-01T00:00:00Z' }),
        ])
        expect(r.last10).toEqual(['D', 'L'])
        expect(r.currentStreak).toEqual({ type: 'L', length: 1 })
    })

    it('한 번에 저장한 게임(같은 날짜·시각)도 저장 순서를 지킨다', () => {
        const r = form([
            game('uuid-b', '2026-06-10', 'opponent', { playedTime: '10:00', createdAt: '2026-06-10T10:00:00.000002Z' }),
            game('uuid-a', '2026-06-10', 'me', { playedTime: '10:00', createdAt: '2026-06-10T10:00:00.000001Z' }),
        ])
        expect(r.last10).toEqual(['W', 'L'])
        expect(r.currentStreak).toEqual({ type: 'L', length: 1 })
    })

    it('입력 순서를 뒤집어도 같은 답(결정적)', () => {
        const games = [
            game('c', '2026-06-09', 'me', { playedTime: '18:00' }),
            game('b', '2026-06-10', 'draw', { playedTime: '09:00' }),
            game('a', '2026-06-10', 'opponent', { playedTime: '11:00' }),
        ]
        expect(form(games).last10).toEqual(form([...games].reverse()).last10)
        expect(form(games).currentStreak).toEqual(form([...games].reverse()).currentStreak)
    })
})

describe('aggregateRecentForm — 최근 N게임과 연속', () => {
    it('최근 n게임만 남기고 왼쪽이 과거 · 오른쪽이 최신', () => {
        const games = Array.from({ length: 12 }, (_, i) =>
            game(`g${i}`, `2026-06-${String(i + 1).padStart(2, '0')}`, i === 11 ? 'opponent' : 'me'))
        const r = form(games)
        expect(r.last10).toHaveLength(10)
        expect(r.last10[r.last10.length - 1]).toBe('L')
        expect(r.last10[0]).toBe('W')
        expect(r.currentStreak).toEqual({ type: 'L', length: 1 })
    })

    it('연속은 날을 넘어 이어진다 — 같은 결과가 최신부터', () => {
        const r = form([
            game('d1', '2026-06-08', 'me', { playedTime: '10:00' }),
            game('d2', '2026-06-09', 'me'),
            game('d3', '2026-06-10', 'me', { playedTime: '09:00' }),
            game('d4', '2026-06-10', 'me', { playedTime: '11:00' }),
        ])
        expect(r.last10).toEqual(['W', 'W', 'W', 'W'])
        expect(r.currentStreak).toEqual({ type: 'W', length: 4 })
    })

    it('빈 입력은 빈 폼', () => {
        expect(form([])).toEqual({ last10: [], currentStreak: null, recentWins: 0, recentLosses: 0, recentDraws: 0 })
    })
})

describe('aggregateRecentForm — 연속은 전체에서 센다(12-24)', () => {
    it('13연승이면 칸은 10개여도 「13」이다', () => {
        const games = Array.from({ length: 13 }, (_, i) => game(`g${i}`, `2026-06-${String(i + 1).padStart(2, '0')}`, 'me'))
        const r = form([game('old-loss', '2026-05-01', 'opponent'), ...games])
        expect(r.last10).toHaveLength(10)
        expect(r.currentStreak).toEqual({ type: 'W', length: 13 })
    })
})

