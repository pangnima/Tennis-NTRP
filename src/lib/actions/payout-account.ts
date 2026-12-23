'use server'

import { callRpc } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { validatePayLink, validatePayoutAccount, type PayoutForm } from '@/lib/profile/payout-account'

/**
 * 정산 계좌 저장(0120) — 내 정보에서만. 계좌번호는 DB가 숫자만 남겨 암호화해 둔다.
 * 송금 링크(0140, 선택)는 계좌를 저장한 뒤 따로 넣는다 — 계좌 함수는 그 칸을 건드리지 않는다(빈 값이면 지운다).
 */
export async function savePayoutAccountAction(input: PayoutForm): Promise<ActionResult> {
    const invalid = validatePayoutAccount(input)
    if (invalid) return { error: invalid }
    const link = validatePayLink(input.payLink)
    if (!link.ok) return { error: link.message }
    return callRpc(
        async (s) => {
            const saved = await s.rpc('set_my_payout_account', { p_bank: input.bank.trim(), p_account_number: input.accountNumber.trim(), p_holder: input.holder.trim() })
            if (saved.error) return saved
            return s.rpc('set_my_pay_link', { p_pay_link: link.value })
        },
        '정산 계좌를 저장하지 못했습니다.',
    )
}

/** 정산 계좌 삭제 — 정산 중인 매칭에서도 곧바로 보이지 않게 된다 */
export async function deletePayoutAccountAction(): Promise<ActionResult> {
    return callRpc((s) => s.rpc('delete_my_payout_account'), '정산 계좌를 지우지 못했습니다.')
}
