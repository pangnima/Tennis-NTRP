import { describe, expect, it } from 'vitest'

import type { Game } from '@/types'

import { buildWeeklyReport, previousWeekKst, resolveWeek, weekOf, weekRangeLabel, weeklyHref } from './weekly'

let seq = 0
/** 복식 한 게임 — 나(me) + 파트너 vs 상대 둘. `won`이면 내 팀이 6:4 */
function game(playedAt: string, partner: { userId?: string; name: string }, won: boolean, sets: Game['sets'] | null = null): Game {
    seq += 1
    return {
        id: `g${seq}`, createdBy: 'me', matchType: 'men_doubles', playedAt, locked: false, createdAt: `2026-01-01T00:00:${String(seq).padStart(2, '0')}Z`,
        sets: sets ?? [won ? { t1: 6, t2: 4 } : { t1: 3, t2: 6 }],
        players: [
            { team: 1, slot: 1, userId: 'me', name: '나', ntrp: 2.5 }, { team: 1, slot: 2, ...partner, ntrp: 2.5 },
            { team: 2, slot: 1, userId: 'x', name: '상대1', ntrp: 2.5 }, { team: 2, slot: 2, userId: 'y', name: '상대2', ntrp: 2.5 },
        ],
    }
}
const WEEK = { start: '2026-12-14', end: '2026-12-20' }

describe('주의 경계(KST, 월~일)', () => {
    it('그 날짜가 속한 주 — 월요일과 일요일은 같은 주다', () => {
        expect(weekOf('2026-12-14')).toEqual(WEEK)
        expect(weekOf('2026-12-17')).toEqual(WEEK)
        expect(weekOf('2026-12-20')).toEqual(WEEK)
        expect(weekOf('2026-12-21').start).toBe('2026-12-21')
    })

    it('지난주 — 월요일 아침(KST)에 부르면 어제 끝난 주다', () => {
        // 일요일 23:30 UTC = 월요일 08:30 KST(크론이 도는 때)
        expect(previousWeekKst(new Date('2026-12-20T23:30:00Z'))).toEqual(WEEK)
        // 같은 주의 일요일 밤(KST)에도 지난주는 그대로다
        expect(previousWeekKst(new Date('2026-12-27T14:00:00Z'))).toEqual(WEEK)
        // KST로는 아직 일요일(UTC 토요일 16시 = 일요일 01시) — 그 앞 주
        expect(previousWeekKst(new Date('2026-12-19T16:00:00Z'))).toEqual({ start: '2026-12-07', end: '2026-12-13' })
    })

    it('해를 넘는 주', () => {
        expect(previousWeekKst(new Date('2027-01-04T01:00:00Z'))).toEqual({ start: '2026-12-28', end: '2027-01-03' })
        expect(weekRangeLabel({ start: '2026-12-28', end: '2027-01-03' })).toBe('12월 28일 (월) ~ 1월 3일 (일)')
    })

    it('주소의 week — 그 주의 월요일로 맞추고, 틀린 글자 · 끝나지 않은 주는 지난주로', () => {
        const now = new Date('2026-12-23T03:00:00Z')
        expect(resolveWeek('2026-12-09', now)).toEqual({ start: '2026-12-07', end: '2026-12-13' })
        expect(resolveWeek(null, now)).toEqual(WEEK)
        expect(resolveWeek('12-09', now)).toEqual(WEEK)
        expect(resolveWeek('2026-12-23', now)).toEqual(WEEK)
        expect(resolveWeek('2027-03-01', now)).toEqual(WEEK)
        expect(weeklyHref('2026-12-14')).toBe('/weekly?week=2026-12-14')
        expect(weeklyHref()).toBe('/weekly')
    })
})

describe('buildWeeklyReport', () => {
    it('그 주에 친 게임이 없으면 전부 비어 있다', () => {
        const r = buildWeeklyReport([game('2026-12-01', { userId: 'p', name: '짝' }, true)], 'me', WEEK, 2.5)
        expect(r).toMatchObject({ games: 0, wins: 0, losses: 0, winRate: null, ntrpBefore: null, ntrpAfter: null, ntrpDelta: null, topPartner: null })
    })

    it('전적은 경기 날짜로 가른다 — 앞뒤 주와 예정 게임은 세지 않는다', () => {
        const games = [
            game('2026-12-13', { userId: 'p', name: '짝' }, true),
            game('2026-12-14', { userId: 'p', name: '짝' }, true),
            game('2026-12-20', { userId: 'p', name: '짝' }, false),
            game('2026-12-21', { userId: 'p', name: '짝' }, true),
            game('2026-12-16', { userId: 'p', name: '짝' }, true, []),
        ]
        expect(buildWeeklyReport(games, 'me', WEEK, 2.5)).toMatchObject({ games: 2, wins: 1, losses: 1, draws: 0, winRate: 50 })
    })

    it('NTRP 변화 = 그 주 첫 게임 전 → 마지막 게임 뒤', () => {
        const games = [
            game('2026-12-01', { userId: 'p', name: '짝' }, true),
            game('2026-12-15', { userId: 'p', name: '짝' }, true),
            game('2026-12-16', { userId: 'p', name: '짝' }, true),
            game('2026-12-25', { userId: 'p', name: '짝' }, false),
        ]
        const r = buildWeeklyReport(games, 'me', WEEK, 2.5)
        expect(r.ntrpBefore).toBeGreaterThan(2.5) // 12-01의 승리가 이미 반영된 값에서 시작한다
        expect(r.ntrpAfter).toBeGreaterThan(r.ntrpBefore ?? 0)
        expect(r.ntrpDelta).toBeCloseTo((r.ntrpAfter ?? 0) - (r.ntrpBefore ?? 0), 10)
    })

    it('최다 파트너 — 회원은 id로, 비회원은 이름으로 모은다', () => {
        const games = [
            game('2026-12-14', { userId: 'p1', name: '닉(김*수)' }, true),
            game('2026-12-15', { name: '비회원' }, true),
            game('2026-12-16', { name: '비회원' }, false),
        ]
        expect(buildWeeklyReport(games, 'me', WEEK, 2.5).topPartner).toEqual({ name: '비회원', games: 2 })
    })

    it('동점이면 더 최근에 함께 선 사람', () => {
        const games = [
            game('2026-12-18', { userId: 'p1', name: '가' }, true),
            game('2026-12-14', { userId: 'p2', name: '나' }, true),
        ]
        expect(buildWeeklyReport(games, 'me', WEEK, 2.5).topPartner).toEqual({ name: '가', games: 1 })
        expect(buildWeeklyReport([...games].reverse(), 'me', WEEK, 2.5).topPartner).toEqual({ name: '가', games: 1 })
    })
})
