/**
 * 매칭 정산(0121) — 코트비를 **누가 냈는지** 매칭룸에서 본다. 돈은 서비스 밖에서 오가고, 여기는 표시만 한다.
 *
 * 화면은 참가자 표 하나다(12-10) — 제목에 「정산 2/3명 · 1인당 N원」, 줄마다 상태 칩, 제목 오른쪽에 [계좌 복사].
 *
 * - 정산은 호스트의 [정산 시작]으로 열린다. 그때 1인당 금액을 확정한다(코트비 ÷ 지금 인원이 미리 채워진다).
 * - **[정산 완료]는 받는 사람만** 누른다(기다리는 단계 없음). 줄은 「행이 있으면 낸 것」이다.
 * - 상태는 둘이다(0122): **미정산 ↔ 정산 완료**([취소]로 되돌린다). 환불이라는 상태는 없다.
 * - **정산 완료된 사람은 명단에서 빠지지 않는다** — 나가기·내보내기·빼기가 막힌다(DB `payment_settled`). 빠져야 하면 받는 사람이 [취소]한 뒤에.
 *   그래서 「정산 n/m명」의 m은 명단이 바뀔 때만 변한다.
 * - 받는 계좌는 **정산 중**에만 참가 회원이 복사할 수 있다: 매칭 종료 7일 전 · 안 낸 사람이 있을 때(화면에 마감 버튼은 없다 — 저절로 닫힌다).
 *
 * 정산은 매칭 상태가 아니다(상태는 둘뿐). 낼 사람을 세는 판정은 DB `match_settlement_dues`의 거울이고, 「정산 중」은 DB가 정한다(`match_settlement_open` — 화면은 계좌 힌트가 왔는지만 본다).
 */
import { formatWon, perPersonFee } from '@/lib/matches/fee'
import type { PayProvider, PayoutHint } from '@/lib/profile/payout-account'

export const SETTLEMENT_AMOUNT_MAX = 10_000_000

export type Settlement = { payeeId: string; amount: number; startedAt: string }
export type Payment = { id: string; userId?: string; name: string; amount: number; paidAt: string }
/** 명단의 한 사람 — `userId`가 없으면 비회원(이름이 열쇠) */
export type SettlementPerson = { userId?: string; name: string }

export type SettlementStatus = 'due' | 'paid'
export type SettlementLine = {
    key: string
    userId?: string
    name: string
    isGuest: boolean
    status: SettlementStatus
}
export type SettlementSummary = {
    /** 낼 사람들(명단에서 받는 사람을 뺀 것) — 명단 순서 그대로 */
    lines: SettlementLine[]
    paidCount: number
    dueCount: number
}

const samePerson = (p: Payment, person: SettlementPerson) =>
    person.userId ? p.userId === person.userId : !p.userId && p.name === person.name

/** 명단과 낸 줄을 맞춘다 — 줄이 있으면 낸 것. DB `match_settlement_dues`의 거울 */
export function summarizeSettlement(roster: SettlementPerson[], payments: Payment[], payeeId: string): SettlementSummary {
    const lines = roster.filter((person) => person.userId !== payeeId).map((person): SettlementLine => ({
        key: person.userId ?? `guest:${person.name}`, userId: person.userId, name: person.name, isGuest: !person.userId,
        status: payments.some((p) => samePerson(p, person)) ? 'paid' : 'due',
    }))
    const paidCount = lines.filter((l) => l.status === 'paid').length
    return { lines, paidCount, dueCount: lines.length - paidCount }
}

/**
 * 명단에 묶였나 — 정산 완료된 사람은 나가기·내보내기·빼기가 막힌다(DB `assert_payment_not_settled`의 거울).
 * 받는 사람의 줄(`line` 없음)과 미정산은 묶이지 않는다.
 */
export const isRosterLocked = (line: Pick<SettlementLine, 'status'> | undefined): boolean => line?.status === 'paid'

/** 참가자 표가 읽는 정산 한 벌 — 참가 회원에게만 온다(비참가자·초대 화면은 null) */
export type MemberSettlement = {
    /** null = 아직 정산을 시작하지 않았다 */
    settlement: Settlement | null
    summary: SettlementSummary
    /** 정산 중인가 — 이때만 [계좌 복사]가 보인다(DB 판정: 안 낸 사람이 있고 매칭 종료 7일 전) */
    open: boolean
    /** 보는 사람이 받는 사람인가 — 줄의 [정산 완료]·[취소]는 이 사람에게만 */
    isPayee: boolean
    /** 보는 사람의 줄이 「미정산」인가 — [계좌 복사]가 채움 버튼이 된다 */
    viewerDue: boolean
    /** 호스트 본인의 정산 계좌(가린 모양) — 없으면 [정산 시작]이 등록하러 가는 길을 보인다 */
    myAccount: PayoutHint | null
    /** 받는 사람의 송금 링크가 있으면 그 서비스(0140) — [토스로 보내기]. 정산 중일 때만 온다 */
    payProvider: PayProvider | null
    /** [정산 시작]에 미리 채울 금액(코트비 ÷ 지금 인원) */
    defaultAmount: number | null
}

/**
 * 매칭 상세가 조회한 정산 한 벌(정산 · 낸 표시 · 받는 계좌 힌트)을 참가자 표가 읽는 모양으로 — 명단은 회원 + 명단의 비회원(0108),
 * 받는 사람이 정해지지 않았으면 호스트다. 정산 중(`open`)은 DB가 판정해 계좌 힌트를 줄 때다.
 */
export function buildMemberSettlement(input: {
    data: { settlement: Settlement | null; payments: Payment[]; hint: PayoutHint | null; payProvider?: PayProvider | null }
    members: readonly { id: string; name: string }[]
    guests: readonly { name: string }[]
    hostId: string
    courtFee: number | undefined
    viewerId: string
    myAccount: PayoutHint | null
}): MemberSettlement {
    const { data, members, guests, hostId, viewerId } = input
    const roster: SettlementPerson[] = [...members.map((m) => ({ userId: m.id, name: m.name })), ...guests.map((g) => ({ name: g.name }))]
    const summary = summarizeSettlement(roster, data.payments, data.settlement?.payeeId ?? hostId)
    return {
        settlement: data.settlement, summary, open: !!data.hint, myAccount: input.myAccount, payProvider: data.hint ? data.payProvider ?? null : null,
        isPayee: data.settlement?.payeeId === viewerId,
        viewerDue: summary.lines.some((l) => l.userId === viewerId && l.status === 'due'),
        defaultAmount: defaultSettlementAmount(input.courtFee, members.length + guests.length),
    }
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

/** 「참가자」 제목 옆 한 줄 — 「정산 2/3명 · 1인당 12,000원」. 분모는 낼 사람(명단에서 받는 사람을 뺀 것) */
export function formatSettlementTitle(s: Pick<SettlementSummary, 'paidCount' | 'dueCount'>, amount: number): string {
    return `정산 ${s.paidCount}/${s.paidCount + s.dueCount}명 · 1인당 ${formatWon(amount)}`
}
