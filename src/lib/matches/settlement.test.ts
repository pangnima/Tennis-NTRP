import { describe, expect, it } from 'vitest'

import {
    buildMemberSettlement, defaultSettlementAmount, formatSettlementTitle, isRosterLocked, summarizeSettlement, validateSettlementAmount,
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

describe('buildMemberSettlement — 매칭 상세가 참가자 표에 넘기는 한 벌', () => {
    const members = [{ id: 'host', name: '호스트' }, { id: 'a', name: '남자01' }]
    const guests = [{ name: '박서연' }]
    const base = { members, guests, hostId: 'host', courtFee: 30000, myAccount: null }

    it('정산 전 — 받는 사람은 호스트, 명단은 회원 + 비회원, 미리 채울 금액은 코트비 ÷ 지금 인원', () => {
        const s = buildMemberSettlement({ ...base, data: { settlement: null, payments: [], hint: null }, viewerId: 'a' })
        expect(s.settlement).toBeNull()
        expect(s.summary.lines.map((l) => l.name)).toEqual(['남자01', '박서연'])
        expect(s.open).toBe(false)
        expect(s.isPayee).toBe(false)
        expect(s.viewerDue).toBe(true)
        expect(s.defaultAmount).toBe(defaultSettlementAmount(30000, 3))
    })

    it('정산 중 — 받는 사람의 표 · 낸 사람은 「미정산」이 아니다 · 계좌 힌트가 있으면 열려 있다', () => {
        const data = {
            settlement: { payeeId: 'host', amount: 10000, startedAt: T(1) },
            payments: [pay({ userId: 'a', name: '남자01' })],
            hint: { bank: '은행', holder: '호스트', last4: '1234' },
        }
        const payee = buildMemberSettlement({ ...base, data, viewerId: 'host' })
        expect(payee.isPayee).toBe(true)
        expect(payee.open).toBe(true)
        expect(buildMemberSettlement({ ...base, data, viewerId: 'a' }).viewerDue).toBe(false)
    })
})
