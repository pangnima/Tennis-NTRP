/**
 * 정산 계좌(0120) — 코트비를 받을 계좌를 내 정보에 한 번 적어 둔다. 저장만으로는 어디에도 보이지 않고,
 * 정산을 시작한 매칭의 **참가 회원에게만 · 정산 중에만** 보인다(0121). 화면에 평소 그리는 것은 가린 모양이다.
 * 검증은 DB `set_my_payout_account`의 거울 — 계좌번호는 숫자만 남겨 7~16자리.
 */
export const BANKS = [
    '카카오뱅크', '토스뱅크', '케이뱅크', '국민은행', '신한은행', '우리은행', '하나은행', '농협은행', '기업은행',
    'SC제일은행', '씨티은행', '새마을금고', '우체국', '신협', '수협은행', '부산은행', '경남은행', '대구은행(iM뱅크)',
    '광주은행', '전북은행', '제주은행', '산업은행', '저축은행',
] as const
export const BANK_OPTIONS = BANKS.map((b) => ({ value: b as string, label: b as string }))

export const PAYOUT_HOLDER_MAX = 20
export const PAYOUT_NUMBER_MIN = 7
export const PAYOUT_NUMBER_MAX = 16

export type PayoutAccount = { bank: string; accountNumber: string; holder: string }
/** 다른 참가자에게 평소 보이는 모양 — 전체 번호는 [계좌 복사]를 누를 때만 받는다 */
export type PayoutHint = { bank: string; holder: string; last4: string }

/** 숫자만 — 하이픈·공백은 적는 사람마다 다르다 */
export function normalizeAccountNumber(value: string): string {
    return value.replace(/[^0-9]/g, '')
}

/** 틀리면 이유, 맞으면 null */
export function validatePayoutAccount(input: PayoutAccount): string | null {
    if (!input.bank.trim()) return '은행을 골라 주세요.'
    if (/[^0-9 -]/.test(input.accountNumber)) return '계좌번호는 숫자와 하이픈(-)만 적어 주세요.'
    const digits = normalizeAccountNumber(input.accountNumber)
    if (digits.length < PAYOUT_NUMBER_MIN || digits.length > PAYOUT_NUMBER_MAX) {
        return `계좌번호를 다시 확인해 주세요(숫자 ${PAYOUT_NUMBER_MIN}~${PAYOUT_NUMBER_MAX}자리).`
    }
    const holder = input.holder.trim()
    if (holder.length < 1 || holder.length > PAYOUT_HOLDER_MAX) return `예금주를 1~${PAYOUT_HOLDER_MAX}자로 적어 주세요.`
    return null
}

/** 예금주 가리기 — 「홍길동」 → 「홍*동」, 「홍길」 → 「홍*」, 한 글자는 그대로 */
export function maskHolder(holder: string): string {
    const chars = [...holder.trim()]
    if (chars.length <= 1) return chars.join('')
    if (chars.length === 2) return `${chars[0]}*`
    return `${chars[0]}${'*'.repeat(chars.length - 2)}${chars[chars.length - 1]}`
}

/** 계좌번호 가리기 — 끝 4자리만 「****1234」 */
export function maskNumber(last4: string): string {
    return `****${last4}`
}

/** 가린 한 줄 — 「카카오뱅크 · 홍*동 · ****1234」 */
export function formatPayoutHint(h: PayoutHint): string {
    return `${h.bank} · ${maskHolder(h.holder)} · ${maskNumber(h.last4)}`
}

/** 복사하는 글 — 송금 앱에 붙여 넣는 한 줄(금액이 있으면 함께) */
export function formatPayoutCopy(a: PayoutAccount, amountText?: string | null): string {
    return [a.bank, a.accountNumber, a.holder, amountText].filter(Boolean).join(' ')
}
