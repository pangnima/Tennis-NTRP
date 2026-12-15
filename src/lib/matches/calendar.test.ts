import { describe, expect, it } from 'vitest'

import { buildCalendarDays, CALENDAR_MATCH_STATE_LABEL, CALENDAR_WEEKDAYS, dayAriaSummary, dayMarks, formatCalendarDay, isRedDay, matchCalendarState, monthGrid, monthOf, shiftMonth } from './calendar'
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

describe('matchCalendarState — 진행 중 · 예정 · 지난', () => {
    // 2026-12-11 15:00 KST
    const now = new Date('2026-12-11T06:00:00Z')

    it('확정 전이고 기록 가능 범위(시작 30분 전 ~ 종료 90분 뒤) 안이면 진행 중', () => {
        expect(matchCalendarState(match('playing', '2026-12-11', '14:00'), now)).toBe('live')   // 16:00 종료 — 치는 중
        expect(matchCalendarState(match('ended', '2026-12-11', '13:00'), now)).toBe('live')     // 15:00 종료 — 기록 가능 시간 이내
        expect(matchCalendarState(match('soon', '2026-12-11', '15:20'), now)).toBe('live')     // 30분 전 — 곧 시작
        expect(matchCalendarState(match('notime', '2026-12-11', undefined), now)).toBe('live')  // 시각 없음 — 그날 전체
    })

    it('기록 가능 시간 90분이 지나면 지난 매칭', () => {
        expect(matchCalendarState(match('old', '2026-12-11', '11:00'), now)).toBe('past')       // 13:00 종료 + 90분 = 14:30
        expect(matchCalendarState(match('yesterday', '2026-12-10', '20:00'), now)).toBe('past')
    })

    it('확정된 매칭은 지난 매칭 — 끝나지 않았어도 결과가 확정됐다', () => {
        expect(matchCalendarState(match('done', '2026-12-11', '14:00', { confirmedAt: '2026-12-11T05:00:00Z' }), now)).toBe('past')
    })

    it('범위 밖(시작 30분 전보다 이르면)은 예정', () => {
        expect(matchCalendarState(match('later', '2026-12-11', '18:00'), now)).toBe('upcoming')
        expect(matchCalendarState(match('tomorrow', '2026-12-12', '10:00'), now)).toBe('upcoming')
    })

    it('자리의 말 — 줄의 글자와 칸의 읽어 주는 말이 같은 표', () => {
        expect(CALENDAR_MATCH_STATE_LABEL).toEqual({ live: '진행 중인 매칭', upcoming: '매칭 예정', past: '지난 매칭' })
    })
})

describe('buildCalendarDays', () => {
    // 2026-12-11 15:00 KST
    const now = new Date('2026-12-11T06:00:00Z')

    it('매칭은 진행 중/예정/지난 셋으로 가른다 — 끝났어도 기록 가능 시간이면 진행 중', () => {
        const days = buildCalendarDays([
            match('ended', '2026-12-11', '10:00'),     // 12:00 종료 + 90분 — 지남
            match('playing', '2026-12-11', '14:00'),   // 16:00 종료 — 진행 중
            match('justEnded', '2026-12-11', '13:00'), // 15:00 종료 — 진행 중(기록 가능 시간)
            match('later', '2026-12-14', '10:00'),
            match('old', '2026-12-05', undefined),     // 시각 없음 — 그날이 끝나면 지남
        ], [], 'me', now)
        expect(days['2026-12-11'].past.map((m) => m.id)).toEqual(['ended'])
        expect(days['2026-12-11'].live.map((m) => m.id)).toEqual(['justEnded', 'playing'])
        expect(days['2026-12-11'].upcoming).toEqual([])
        expect(days['2026-12-14'].upcoming.map((m) => m.id)).toEqual(['later'])
        expect(days['2026-12-05'].past.map((m) => m.id)).toEqual(['old'])
    })

    it('홈 「현재 진행 중인 매칭」과 같은 판정 — 확정된 매칭은 진행 중이 아니다', () => {
        const days = buildCalendarDays([match('confirmed', '2026-12-11', '14:00', { confirmedAt: '2026-12-11T05:30:00Z' })], [], 'me', now)
        expect(days['2026-12-11'].live).toEqual([])
        expect(days['2026-12-11'].past.map((m) => m.id)).toEqual(['confirmed'])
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

    it('진행 중인 매칭은 노란 점(매칭 예정)이고 「친 날」은 아니다', () => {
        const live = buildCalendarDays([match('playing', '2026-12-11', '14:00')], [], 'me', now)
        expect(dayMarks(live['2026-12-11'])).toEqual({ upcoming: true, played: false })
        expect(dayAriaSummary(live['2026-12-11'])).toBe('진행 중인 매칭 1건')
    })

    it('칸의 말 — 일정이 없으면 빈 글', () => {
        expect(dayAriaSummary(days['2026-12-14'])).toBe('매칭 예정 1건, 1게임')
        expect(dayAriaSummary(days['2026-12-10'])).toBe('지난 매칭 1건, 1게임')
        expect(dayAriaSummary(undefined)).toBe('')
    })
})
