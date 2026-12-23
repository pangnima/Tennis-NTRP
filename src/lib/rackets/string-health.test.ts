import { describe, expect, it } from 'vitest'

import { daysSince, formatUsed, gaugePercent, healthLine, STRING_DEFAULTS, STRING_TYPES, STRING_TYPE_HELP, stringHealth, usedGames, type UsageGame } from '@/lib/rackets/string-health'

const g = (playedAt: string, matchType = 'men_doubles', scored = true): UsageGame => ({ playedAt, matchType, scored })

describe('쓴 게임 수', () => {
    it('복식 1 · 단식 2', () => {
        expect(usedGames('2026-12-01', [g('2026-12-02'), g('2026-12-03', 'mixed_doubles'), g('2026-12-04', 'singles')], [])).toBe(4)
    })

    it('줄을 간 다음 날부터 센다 — 교체한 날과 그 전의 게임은 뺀다', () => {
        expect(usedGames('2026-12-10', [g('2026-12-09'), g('2026-12-10'), g('2026-12-11')], [])).toBe(1)
    })

    it('교체한 날의 레슨 — [교체 완료] 뒤에 더한 것만 센다(이력은 최근 순)', () => {
        const logs = [
            { kind: 'lesson', gameDelta: 2, occurredOn: '2026-12-10' },      // 교체 뒤
            { kind: 'restring', gameDelta: 0, occurredOn: '2026-12-10' },
            { kind: 'lesson', gameDelta: 2, occurredOn: '2026-12-10' },      // 교체 전(옛 줄)
        ]
        expect(usedGames('2026-12-10', [], logs)).toBe(2)
        // 교체 이력이 없는 날(등록 · 수정으로 정한 날)은 그날 레슨을 모두 센다
        expect(usedGames('2026-12-10', [], [logs[0], logs[2]])).toBe(4)
    })

    it('예정 게임(스코어 없음)은 세지 않는다', () => {
        expect(usedGames('2026-12-01', [g('2026-12-02', 'singles', false), g('2026-12-02')], [])).toBe(1)
    })

    it('레슨은 2게임씩 — 교체 전 레슨 · 교체 이력은 세지 않는다', () => {
        const logs = [
            { kind: 'lesson', gameDelta: 2, occurredOn: '2026-12-05' },
            { kind: 'lesson', gameDelta: 2, occurredOn: '2026-11-20' },
            { kind: 'restring', gameDelta: 0, occurredOn: '2026-12-01' },
        ]
        expect(usedGames('2026-12-01', [g('2026-12-02')], logs)).toBe(3)
    })

    it('주력이 아닌 라켓은 경기 기록을 세지 않고 레슨만 센다', () => {
        expect(usedGames('2026-12-01', [g('2026-12-02')], [{ kind: 'lesson', gameDelta: 2, occurredOn: '2026-12-03' }], false)).toBe(2)
    })
})

describe('지난 날 수', () => {
    it('날짜 글자끼리의 차 — 달을 넘겨도 맞다', () => {
        expect(daysSince('2026-11-22', '2026-12-24')).toBe(32)
        expect(daysSince('2026-12-24', '2026-12-24')).toBe(0)
        expect(daysSince('2026-12-25', '2026-12-24')).toBe(0)
    })
})

describe('상태', () => {
    const h = (used: number, days: number) => stringHealth({ used, days, targetGames: 40, targetDays: 90 })

    it('둘 가운데 더 찬 쪽이 정한다', () => {
        expect(h(18, 32).status).toBe('ok')
        expect(h(10, 72).status).toBe('soon')   // 날짜 80%
        expect(h(40, 5).status).toBe('due')     // 게임 100%
        expect(h(18, 32).ratio).toBeCloseTo(0.45)
    })

    it('경계 — 80% 미만 양호 · 80%부터 임박 · 100%부터 권장', () => {
        expect(h(31, 0).status).toBe('ok')      // 77.5%
        expect(h(32, 0).status).toBe('soon')    // 80%
        expect(h(39, 0).status).toBe('soon')
        expect(h(40, 0).status).toBe('due')
        expect(h(0, 71).status).toBe('ok')
        expect(h(0, 72).status).toBe('soon')
        expect(h(0, 90).status).toBe('due')
    })

    it('글자 — 두 지표를 나란히', () => {
        expect(healthLine(h(18, 32))).toBe('18 / 40게임 · 32 / 90일')
        expect(formatUsed(18.5)).toBe('18.5')
        expect(gaugePercent(0.456)).toBe(46)
        expect(gaugePercent(1.7)).toBe(100)
    })
})

describe('종류', () => {
    it('네 종류 모두 권장값과 설명이 있다', () => {
        for (const type of STRING_TYPES) {
            expect(STRING_DEFAULTS[type].games).toBeGreaterThan(0)
            expect(STRING_TYPE_HELP.some((help) => help.type === type)).toBe(true)
        }
        expect(STRING_DEFAULTS.poly).toEqual({ games: 40, days: 90 })
        expect(STRING_DEFAULTS.gut).toEqual({ games: 80, days: 180 })
    })
})
