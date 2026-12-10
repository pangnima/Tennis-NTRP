/**
 * 매칭 정산(0121) — 코트비를 **누가 냈는지** 매칭룸에서 본다. 돈은 서비스 밖에서 오가고, 여기는 표시만 한다.
 *
 * - 정산은 호스트의 [정산 시작]으로 열린다. 그때 1인당 금액을 확정한다(코트비 ÷ 지금 인원이 미리 채워진다).
 * - **[정산 완료]는 받는 사람만** 누른다(기다리는 단계 없음). 줄은 「행이 있으면 낸 것」이다.
 * - 낸 사람이 명단에서 빠지면 줄이 남아 「환불할 사람」에 뜬다 → [환불 완료].
 * - 받는 계좌는 **정산 중**에만 참가 회원에게 보인다: 마감 전 · 매칭 종료 7일 전 · 안 낸 사람이 있을 때.
 *
 * 정산은 매칭 상태가 아니다(상태는 둘뿐). 이 파일의 판정은 DB `match_settlement_dues`·`match_settlement_open`의 거울이다.
 */
import { perPersonFee } from '@/lib/matches/fee'
import { matchEndAt } from '@/lib/matches/when'
import type { TennisMatch } from '@/types'

/** 매칭이 끝나고 이만큼 지나면 계좌가 닫힌다 */
export const SETTLEMENT_OPEN_DAYS = 7
export const SETTLEMENT_AMOUNT_MAX = 10_000_000

export type Settlement = { payeeId: string; amount: number; startedAt: string; closedAt?: string }
export type Payment = { id: string; userId?: string; name: string; amount: number; paidAt: string; refundedAt?: string }
/** 명단의 한 사람 — `userId`가 없으면 비회원(이름이 열쇠) */
export type SettlementPerson = { userId?: string; name: string; joinedAt: string }

export type SettlementStatus = 'due' | 'paid' | 'refunded'
export type SettlementLine = {
    key: string
    userId?: string
    name: string
    isGuest: boolean
    status: SettlementStatus
    /** 낸 줄(환불·취소의 대상) — `paid`일 때만 */
    paymentId?: string
}
export type SettlementSummary = {
    /** 낼 사람들(명단에서 받는 사람을 뺀 것) — 명단 순서 그대로 */
    lines: SettlementLine[]
    /** 낸 뒤 명단에서 빠진 사람 — 돌려줘야 한다 */
    refundDue: Payment[]
    paidCount: number
    dueCount: number
}

const samePerson = (p: Payment, person: SettlementPerson) =>
    person.userId ? p.userId === person.userId : !p.userId && p.name === person.name

/**
 * 명단과 낸 줄을 맞춘다. 환불받고 명단에 그대로 있는 사람은 「환불 완료」(낼 사람이 아니다 — 불참),
 * 환불 뒤에 **다시 들어온** 사람은 다시 낼 사람이다(환불 시각 < 들어온 시각).
 */
export function summarizeSettlement(roster: SettlementPerson[], payments: Payment[], payeeId: string): SettlementSummary {
    const payers = roster.filter((person) => person.userId !== payeeId)
    const lines = payers.map((person): SettlementLine => {
        const mine = payments.filter((p) => samePerson(p, person))
        const live = mine.find((p) => !p.refundedAt)
        // 시각은 글자가 아니라 값으로 견준다(DB가 소수 자리를 줄여 보내면 글자 비교가 어긋난다)
        const refunded = mine.some((p) => p.refundedAt && Date.parse(p.refundedAt) >= Date.parse(person.joinedAt))
        return {
            key: person.userId ?? `guest:${person.name}`, userId: person.userId, name: person.name, isGuest: !person.userId,
            status: live ? 'paid' : refunded ? 'refunded' : 'due', paymentId: live?.id,
        }
    })
    const refundDue = payments.filter((p) => !p.refundedAt && !roster.some((person) => samePerson(p, person)))
    return {
        lines, refundDue,
        paidCount: lines.filter((l) => l.status === 'paid').length,
        dueCount: lines.filter((l) => l.status === 'due').length,
    }
}

/** 정산 중인가 — 이때만 받는 계좌가 보인다 */
export function isSettlementOpen(
    settlement: Pick<Settlement, 'closedAt'>, match: Pick<TennisMatch, 'playedAt' | 'playedTime' | 'durationMinutes'>,
    dueCount: number, now: Date = new Date(),
): boolean {
    if (settlement.closedAt) return false
    return matchEndAt(match).getTime() + SETTLEMENT_OPEN_DAYS * 86_400_000 > now.getTime() && dueCount > 0
}

/** [정산 시작]에 미리 채우는 1인당 금액 — 코트비 ÷ **지금 인원**(정원이 아니다: 덜 찬 매칭에서 합계가 모자라지 않게). 100원 올림 */
export function defaultSettlementAmount(courtFee: number | undefined, headcount: number): number | null {
    if (!courtFee || headcount < 1) return null
    return perPersonFee(courtFee, headcount)
}

/** 틀리면 이유, 맞으면 null */
export function validateSettlementAmount(amount: number | undefined): string | null {
    if (amount === undefined) return '1인당 금액을 적어 주세요.'
    if (!Number.isInteger(amount) || amount < 1 || amount > SETTLEMENT_AMOUNT_MAX) return '1인당 금액은 1원~1,000만 원으로 적어 주세요.'
    return null
}

/** 「3/5명 정산 완료」 — 분모는 낼 사람(환불받은 불참자는 뺀다) */
export function formatSettlementProgress(s: Pick<SettlementSummary, 'paidCount' | 'dueCount'>): string {
    return `${s.paidCount}/${s.paidCount + s.dueCount}명 정산 완료`
}
