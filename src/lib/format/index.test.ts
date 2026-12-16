import { describe, expect, it } from 'vitest'
import { HOUR_OPTIONS, formatDayLongWithWeekday, formatDayWithWeekday, todayIsoKst } from './index'

describe('HOUR_OPTIONS', () => {
    it('00시~23시 24개, 값은 HH:00', () => {
        expect(HOUR_OPTIONS).toHaveLength(24)
        expect(HOUR_OPTIONS[0]).toEqual({ value: '00:00', label: '0시' })
        expect(HOUR_OPTIONS[23]).toEqual({ value: '23:00', label: '23시' })
    })
})

describe('formatDayWithWeekday', () => {
    it('월.일 (요일) — 한 자리 월·일은 0을 채운다', () => {
        expect(formatDayWithWeekday('2026-11-26')).toBe('11.26 (목)')
        expect(formatDayWithWeekday('2026-01-04')).toBe('01.04 (일)')
        expect(formatDayWithWeekday('2026-03-07')).toBe('03.07 (토)')
    })

    it('요일은 날짜 문자열만으로 정한다(실행 환경의 시간대에 밀리지 않는다)', () => {
        // 2024-02-29(윤일)는 목요일, 해가 바뀌는 날도 그대로
        expect(formatDayWithWeekday('2024-02-29')).toBe('02.29 (목)')
        expect(formatDayWithWeekday('2026-12-31')).toBe('12.31 (목)')
        expect(formatDayWithWeekday('2027-01-01')).toBe('01.01 (금)')
    })

    it('형식 불일치는 그대로 반환한다', () => {
        expect(formatDayWithWeekday('')).toBe('')
        expect(formatDayWithWeekday('abc')).toBe('abc')
    })
})

describe('formatDayLongWithWeekday', () => {
    it('문장·제목의 날짜 — 「12월 16일 (수)」, 한 자리 월·일은 0을 채우지 않는다', () => {
        expect(formatDayLongWithWeekday('2026-12-16')).toBe('12월 16일 (수)')
        expect(formatDayLongWithWeekday('2026-01-04')).toBe('1월 4일 (일)')
    })

    it('요일은 목록의 날짜 칸(formatDayWithWeekday)과 같은 표에서 온다', () => {
        expect(formatDayLongWithWeekday('2026-11-26')).toBe('11월 26일 (목)')
        expect(formatDayWithWeekday('2026-11-26')).toBe('11.26 (목)')
    })

    it('형식 불일치는 그대로 반환한다', () => {
        expect(formatDayLongWithWeekday('abc')).toBe('abc')
    })
})

describe('todayIsoKst', () => {
    it('KST 기준 날짜 — UTC 15시가 넘으면 다음 날이다', () => {
        expect(todayIsoKst(new Date('2026-11-25T14:59:00Z'))).toBe('2026-11-25')
        expect(todayIsoKst(new Date('2026-11-25T15:00:00Z'))).toBe('2026-11-26')
    })
})
