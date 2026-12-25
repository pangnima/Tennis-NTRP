import { describe, expect, it } from 'vitest'

import {
    WEEKDAY_OPTIONS, clubRecurringHref, clubRecurringMatchHref, findRecurringMatch, nextOccurrence, parseWeekday,
    recurringDateLabel, recurringInputError, recurringSummary, type ClubRecurringInput,
} from './recurring'

const INPUT: ClubRecurringInput = {
    weekday: 2, startTime: '20:00', durationMinutes: 120, matchType: 'men_doubles', surface: 'hard',
    courtName: '양재 시민의숲', courtNo: null, capacity: 8, courtFee: 40000, title: '화요 정기 모임', notes: null,
}

/** 한국 시각 → Date */
const kst = (iso: string) => new Date(`${iso}+09:00`)

describe('nextOccurrence — 다음 모임의 날짜(한국 시각)', () => {
    // 2026-12-25는 금요일이다
    it('다가오는 그 요일을 준다', () => {
        expect(nextOccurrence(2, '20:00', kst('2026-12-25T10:00:00'))).toBe('2026-12-29')
        expect(nextOccurrence(6, '07:00', kst('2026-12-25T10:00:00'))).toBe('2026-12-26')
        expect(nextOccurrence(4, '07:00', kst('2026-12-25T10:00:00'))).toBe('2026-12-31')
    })

    it('오늘이 그 요일이고 시작 전이면 오늘', () => {
        expect(nextOccurrence(5, '20:00', kst('2026-12-25T19:59:00'))).toBe('2026-12-25')
    })

    it('오늘이 그 요일인데 이미 시작했으면 다음 주', () => {
        expect(nextOccurrence(5, '20:00', kst('2026-12-25T20:00:00'))).toBe('2027-01-01')
        expect(nextOccurrence(5, '06:00', kst('2026-12-25T23:30:00'))).toBe('2027-01-01')
    })

    it('한국 시각으로 센다 — UTC로는 아직 전날이어도', () => {
        // 한국 토요일 08:00 = UTC 금요일 23:00
        expect(nextOccurrence(6, '09:00', new Date('2026-12-25T23:00:00Z'))).toBe('2026-12-26')
        expect(nextOccurrence(6, '07:00', new Date('2026-12-25T23:00:00Z'))).toBe('2027-01-02')
    })
})

describe('recurringSummary · recurringDateLabel', () => {
    it('매칭 탭의 한 줄', () => {
        expect(recurringSummary({ ...INPUT })).toBe('매주 화 20:00 · 양재 시민의숲 · 남복 · 8명')
    })

    it('버튼 옆의 날짜', () => {
        expect(recurringDateLabel(INPUT, kst('2026-12-25T10:00:00'))).toBe('12.29 (화)')
    })
})

describe('findRecurringMatch — 이미 만든 매칭 찾기', () => {
    const now = kst('2026-12-25T10:00:00')
    const matches = [
        { id: 'a', playedAt: '2026-12-22', playedTime: '20:00' },
        { id: 'b', playedAt: '2026-12-29', playedTime: '18:00' },
        { id: 'c', playedAt: '2026-12-29', playedTime: '20:00:00' },
    ]

    it('날짜와 시작 시각이 같은 매칭을 찾는다(초가 붙은 시각도)', () => {
        expect(findRecurringMatch(matches, INPUT, now)?.id).toBe('c')
    })

    it('없으면 null — 지난 주의 매칭은 세지 않는다', () => {
        expect(findRecurringMatch(matches.slice(0, 2), INPUT, now)).toBeNull()
        expect(findRecurringMatch([{ playedAt: '2026-12-29' }], INPUT, now)).toBeNull()
    })
})

describe('recurringInputError — 폼의 검사', () => {
    it('맞는 값은 null', () => {
        expect(recurringInputError(INPUT)).toBeNull()
        expect(recurringInputError({ ...INPUT, courtFee: null, notes: '공 지참' })).toBeNull()
    })

    it('틀린 값마다 한 줄', () => {
        expect(recurringInputError({ ...INPUT, weekday: 7 })).toContain('요일')
        expect(recurringInputError({ ...INPUT, startTime: '' })).toContain('시작')
        expect(recurringInputError({ ...INPUT, durationMinutes: Number.NaN })).toContain('종료')
        expect(recurringInputError({ ...INPUT, courtName: '  ' })).toContain('코트명')
        expect(recurringInputError({ ...INPUT, capacity: 1 })).toContain('인원')
        expect(recurringInputError({ ...INPUT, capacity: Number.NaN })).toContain('인원')
        expect(recurringInputError({ ...INPUT, courtFee: -1 })).toContain('코트 비용')
        expect(recurringInputError({ ...INPUT, notes: '가'.repeat(501) })).toContain('메모')
        expect(recurringInputError({ ...INPUT, title: ' ' })).toContain('방 제목')
    })
})

describe('요일 · 주소', () => {
    it('요일 셀렉트는 월요일부터 일요일까지', () => {
        expect(WEEKDAY_OPTIONS.map((o) => o.value)).toEqual(['1', '2', '3', '4', '5', '6', '0'])
        expect(WEEKDAY_OPTIONS[0].label).toBe('매주 월요일')
    })

    it('요일 값은 0~6만', () => {
        expect(parseWeekday('0')).toBe(0)
        expect(parseWeekday(6)).toBe(6)
        expect(parseWeekday('7')).toBeNull()
        expect(parseWeekday('')).toBeNull()
        expect(parseWeekday(undefined)).toBeNull()
        expect(parseWeekday(1.5)).toBeNull()
    })

    it('주소 — 값은 싣지 않고 id만', () => {
        expect(clubRecurringHref('abc')).toBe('/clubs/abc/recurring')
        expect(clubRecurringMatchHref('abc', 't1')).toBe('/matches/new?club=abc&recurring=t1')
    })
})
