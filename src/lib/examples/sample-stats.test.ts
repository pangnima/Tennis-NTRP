import { describe, expect, it } from 'vitest'

import { buildSampleGames } from './sample-games'
import { buildSampleStats } from './sample-stats'

/** 예시 조각은 실제 집계 함수가 낸 값을 그린다 — 집계 규칙이나 예시 게임이 바뀌어 카드가 비면 여기서 잡힌다 */
describe('예시 통계 — 카드마다 그릴 것이 있다', () => {
    // 해가 바뀌는 날·달이 바뀌는 날에도 같아야 한다
    const DAYS = ['2026-12-10', '2027-01-01', '2027-03-01']

    it.each(DAYS)('%s 기준으로 모든 카드가 채워진다', (today) => {
        const s = buildSampleStats(today)
        expect(s.summary).toMatchObject({ games: 24, wins: 16, losses: 8, winRate: 67 })
        expect(s.rating.matchesPlayed).toBe(24)
        expect(s.rating.provisional).toBe(false)
        expect(s.rating.history).toHaveLength(24)
        expect(s.trendYears.length).toBeGreaterThan(0)
        expect(s.rivals.map((r) => r.key)).toEqual(['sample-doyun'])
        expect(s.chemistry.length).toBe(2)
        expect(s.diagnosis.strengths.length).toBeGreaterThan(0)
        expect(s.diagnosis.weaknesses.length).toBeGreaterThan(0)
        expect(s.surfaceStats.hard.total).toBe(20)
        expect(s.surfaceStats.clay.total).toBe(4)
    })

    it('묶음은 최신순 — 첫 묶음은 매칭 복식, 둘째는 직접 기록 단식', () => {
        const [first, second] = buildSampleStats('2026-12-10').sessions
        expect(first).toMatchObject({ kind: 'match', title: '퇴근 후 남복', matchType: 'men_doubles', playedAt: '2026-12-08', role: 'guest', people: 4 })
        expect(second).toMatchObject({ kind: 'direct', matchType: 'singles', playedAt: '2026-12-05', people: 2 })
        expect(first.games).toHaveLength(3)
    })

    it('게임은 오늘보다 앞선 날짜만, 최신순으로', () => {
        const games = buildSampleGames('2026-12-10')
        expect(games.every((g) => g.playedAt < '2026-12-10')).toBe(true)
        const stamps = games.map((g) => g.createdAt)
        expect(stamps).toEqual([...stamps].sort().reverse())
    })
})
