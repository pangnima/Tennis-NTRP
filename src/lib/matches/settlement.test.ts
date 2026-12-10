import { describe, expect, it } from 'vitest'

import {
    defaultSettlementAmount, formatSettlementTitle, isRosterLocked, isSettlementOpen, summarizeSettlement, validateSettlementAmount,
    type Payment, type SettlementPerson,
} from '@/lib/matches/settlement'

const T = (h: number) => `2026-12-10T${String(h).padStart(2, '0')}:00:00+09:00`
const roster: SettlementPerson[] = [
    { userId: 'host', name: '호스트' },
    { userId: 'a', name: '남자01' },
    { userId: 'b', name: '남자02' },
    { name: '박서연' },
]
const pay = (over: Partial<Payment>): Payment => ({ id: 'p', name: '남자01', amount: 10000, paidAt: T(3), ...over })

describe('summarizeSettlement', () => {
    it('받는 사람은 낼 사람이 아니다 — 처음엔 모두 미정산', () => {
        const s = summarizeSettlement(roster, [], 'host')
        expect(s.lines.map((l) => [l.name, l.status])).toEqual([['남자01', 'due'], ['남자02', 'due'], ['박서연', 'due']])
        expect([s.paidCount, s.dueCount]).toEqual([0, 3])
    })
    it('낸 줄이 있으면 정산 완료 — 비회원은 이름으로 맞춘다', () => {
        const s = summarizeSettlement(roster, [pay({ id: 'p1', userId: 'a' }), pay({ id: 'p2', name: '박서연' })], 'host')
        expect(s.lines.map((l) => l.status)).toEqual(['paid', 'due', 'paid'])
        expect(formatSettlementTitle(s, 12000)).toBe('정산 2/3명 · 1인당 12,000원')
    })
    it('회원의 줄은 같은 이름의 비회원 것이 아니다', () => {
        const s = summarizeSettlement([{ name: '남자01' }], [pay({ userId: 'a' })], 'host')
        expect(s.lines[0].status).toBe('due')
    })
    it('분모는 명단이 정한다 — 정산 완료·취소로는 변하지 않는다', () => {
        const total = (pays: Payment[]) => { const s = summarizeSettlement(roster, pays, 'host'); return s.paidCount + s.dueCount }
        expect([total([]), total([pay({ userId: 'a' })]), total([pay({ userId: 'a' }), pay({ userId: 'b' }), pay({ name: '박서연' })])]).toEqual([3, 3, 3])
        expect(summarizeSettlement(roster.filter((p) => p.userId !== 'b'), [], 'host').lines).toHaveLength(2)
    })
    it('정산 완료된 사람만 명단에 묶인다', () => {
        const s = summarizeSettlement(roster, [pay({ userId: 'a' })], 'host')
        expect(s.lines.map(isRosterLocked)).toEqual([true, false, false])
        expect(isRosterLocked(undefined)).toBe(false)
    })
})

describe('isSettlementOpen', () => {
    const match = { playedAt: '2026-12-10', playedTime: '10:00', durationMinutes: 120 }
    it('마감 전 · 종료 7일 전 · 안 낸 사람이 있을 때만 열려 있다', () => {
        const now = new Date('2026-12-12T00:00:00+09:00')
        expect(isSettlementOpen({}, match, 2, now)).toBe(true)
        expect(isSettlementOpen({}, match, 0, now)).toBe(false)
        expect(isSettlementOpen({ closedAt: T(13) }, match, 2, now)).toBe(false)
        expect(isSettlementOpen({}, match, 2, new Date('2026-12-17T12:01:00+09:00'))).toBe(false)
    })
})

describe('금액', () => {
    it('기본값은 코트비 ÷ 지금 인원(100원 올림)', () => {
        expect(defaultSettlementAmount(40000, 3)).toBe(13400)
        expect(defaultSettlementAmount(40000, 4)).toBe(10000)
        expect(defaultSettlementAmount(undefined, 4)).toBeNull()
        expect(defaultSettlementAmount(0, 4)).toBeNull()
    })
    it('1원~1,000만 원의 정수만', () => {
        expect(validateSettlementAmount(10000)).toBeNull()
        expect(validateSettlementAmount(undefined)).not.toBeNull()
        expect(validateSettlementAmount(0)).not.toBeNull()
        expect(validateSettlementAmount(Number.NaN)).not.toBeNull()
        expect(validateSettlementAmount(10_000_001)).not.toBeNull()
    })
})
