import { describe, expect, it } from 'vitest'

import { buildCalendarDays, CALENDAR_WEEKDAYS, dayAriaSummary, dayMarks, formatCalendarDay, isRedDay, monthGrid, monthOf, shiftMonth } from './calendar'
import { HOLIDAY_YEARS, holidayName } from './holidays'
import type { Game, TennisMatch } from '@/types'

const game = (id: string, playedAt: string, t1: number, t2: number, scored = true): Game => ({
    id, createdBy: 'me', matchType: 'singles', playedAt, sets: scored ? [{ t1, t2 }] : [],
    players: [{ team: 1, slot: 1, userId: 'me', name: '나' }, { team: 2, slot: 1, name: '상대' }],
    locked: false, createdAt: id,
})
const match = (id: string, playedAt: string, playedTime: string | undefined, over: Partial<TennisMatch> = {}): TennisMatch => ({
    id, hostId: 'me', title: `${id} 제목`, matchType: 'men_doubles', playedAt, playedTime, durationMinutes: 120,
    courtName: '올림픽공원', capacity: 4, isListed: true, createdAt: '', ...over,
})

describe('monthGrid — 일요일 시작(일~토)', () => {
    it('요일 줄은 일~토', () => {
        expect(CALENDAR_WEEKDAYS.join('')).toBe('일월화수목금토')
    })

    it('2026년 12월: 화요일에 시작해 다섯 주, 앞뒤는 이웃 달로 채운다', () => {
        const grid = monthGrid({ year: 2026, month: 12 })
        expect(grid).toHaveLength(5)
        expect(grid[0]).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
        expect(grid[4][4]).toBe('2026-12-31')
        expect(grid[4][6]).toBe('2027-01-02')
    })

    it('윤년 2월(2028)은 29일까지, 주마다 일곱 칸', () => {
        const days = monthGrid({ year: 2028, month: 2 }).flat()
        expect(days).toContain('2028-02-29')
        expect(days).not.toContain('2028-02-30')
        expect(days.length % 7).toBe(0)
    })

    it('일요일에 시작해 토요일에 끝나는 달은 채움이 없다(2026년 2월 — 네 주)', () => {
        const grid = monthGrid({ year: 2026, month: 2 })
        expect(grid).toHaveLength(4)
        expect(grid[0][0]).toBe('2026-02-01')
        expect(grid[3][6]).toBe('2026-02-28')
    })

    it('모든 주의 첫 칸은 일요일', () => {
        for (const month of [1, 5, 8, 12]) {
            for (const week of monthGrid({ year: 2027, month })) expect(new Date(`${week[0]}T00:00:00Z`).getUTCDay()).toBe(0)
        }
    })
})

describe('빨간날 — 일요일 · 공휴일', () => {
    it('일요일은 빨간날, 토요일은 아니다', () => {
        expect(isRedDay('2026-12-13')).toBe(true)
        expect(isRedDay('2026-12-12')).toBe(false)
    })

    it('평일의 공휴일·대체공휴일·토요일과 겹친 공휴일', () => {
        expect(holidayName('2026-12-25')).toBe('성탄절')
        expect(isRedDay('2026-12-25')).toBe(true)
        expect(holidayName('2027-02-09')).toBe('대체공휴일(설날)')
        expect(holidayName('2027-05-13')).toBe('부처님오신날')
        expect(isRedDay('2027-07-17')).toBe(true) // 제헌절(토)
        expect(holidayName('2026-12-24')).toBeNull()
    })

    it('표가 있는 해 — 다음 해 표를 덧붙이면 이 줄도 고친다', () => {
        expect(HOLIDAY_YEARS).toEqual([2026, 2027])
    })

    it('표에 없는 해는 일요일만 빨갛다(틀린 날을 칠하지 않는다)', () => {
        expect(isRedDay('2028-01-03')).toBe(false) // 월요일
        expect(isRedDay('2028-01-02')).toBe(true)  // 일요일
    })
})

describe('shiftMonth · monthOf · formatCalendarDay', () => {
    it('연도 경계를 넘는다', () => {
        expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 })
        expect(shiftMonth({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 })
        expect(shiftMonth({ year: 2026, month: 6 }, -18)).toEqual({ year: 2024, month: 12 })
    })

    it('날짜에서 달을, 날짜에서 제목을', () => {
        expect(monthOf('2026-12-11')).toEqual({ year: 2026, month: 12 })
        expect(formatCalendarDay('2026-12-14')).toBe('12월 14일 (월)')
        expect(formatCalendarDay('2026-12-13')).toBe('12월 13일 (일)')
    })
})

describe('buildCalendarDays', () => {
    // 2026-12-11 15:00 KST
    const now = new Date('2026-12-11T06:00:00Z')

    it('매칭은 종료 시각으로 예정/지난을 가른다 — 진행 중은 예정', () => {
        const days = buildCalendarDays([
            match('ended', '2026-12-11', '10:00'),     // 12:00 종료 — 지남
            match('playing', '2026-12-11', '14:00'),   // 16:00 종료 — 진행 중
            match('later', '2026-12-14', '10:00'),
            match('old', '2026-12-05', undefined),     // 시각 없음 — 그날이 끝나면 지남
        ], [], 'me', now)
        expect(days['2026-12-11'].past.map((m) => m.id)).toEqual(['ended'])
        expect(days['2026-12-11'].upcoming.map((m) => m.id)).toEqual(['playing'])
        expect(days['2026-12-14'].upcoming.map((m) => m.id)).toEqual(['later'])
        expect(days['2026-12-05'].past.map((m) => m.id)).toEqual(['old'])
    })

    it('매칭 한 줄은 제목·시간·코트 — 제목이 없으면 종목으로 부른다', () => {
        const days = buildCalendarDays([match('a', '2026-12-20', '10:00', { title: undefined, courtNo: '3' })], [], 'me', now)
        expect(days['2026-12-20'].upcoming[0]).toEqual({ id: 'a', title: '남복 매칭', hours: '10:00~12:00', court: '올림픽공원 · 3번 코트' })
    })

    it('같은 날의 매칭은 시간순', () => {
        const days = buildCalendarDays([match('pm', '2026-12-20', '18:00'), match('am', '2026-12-20', '08:00')], [], 'me', now)
        expect(days['2026-12-20'].upcoming.map((m) => m.id)).toEqual(['am', 'pm'])
    })

    it('같은 날 게임 여러 개를 한 전적으로 — 스코어 없는 예정 게임은 세지 않는다', () => {
        const days = buildCalendarDays([], [
            game('g1', '2026-12-10', 6, 4), game('g2', '2026-12-10', 3, 6), game('g3', '2026-12-10', 6, 2),
            game('plan', '2026-12-12', 0, 0, false),
        ], 'me', now)
        expect(days['2026-12-10'].tally).toEqual({ games: 3, wins: 2, losses: 1, draws: 0 })
        expect(days['2026-12-12']).toBeUndefined()
    })

    it('내가 뛰지 않은 게임은 내 일정이 아니다', () => {
        expect(buildCalendarDays([], [game('g1', '2026-12-10', 6, 4)], 'someone-else', now)).toEqual({})
    })
})

describe('dayMarks · dayAriaSummary — 점과 읽어 주는 말', () => {
    const now = new Date('2026-12-11T06:00:00Z')
    const days = buildCalendarDays(
        [match('later', '2026-12-14', '10:00'), match('ended', '2026-12-10', '10:00')],
        [game('g1', '2026-12-10', 6, 4), game('g2', '2026-12-14', 6, 4)],
        'me', now,
    )

    it('표시는 둘뿐 — 매칭 예정 · 친 날(게임이나 지난 매칭)', () => {
        expect(dayMarks(days['2026-12-14'])).toEqual({ upcoming: true, played: true })
        expect(dayMarks(days['2026-12-10'])).toEqual({ upcoming: false, played: true })
        expect(dayMarks(undefined)).toEqual({ upcoming: false, played: false })
    })

    it('칸의 말 — 일정이 없으면 빈 글', () => {
        expect(dayAriaSummary(days['2026-12-14'])).toBe('매칭 예정 1건, 1게임')
        expect(dayAriaSummary(days['2026-12-10'])).toBe('지난 매칭 1건, 1게임')
        expect(dayAriaSummary(undefined)).toBe('')
    })
})
