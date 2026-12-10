'use server'

import { callRpc } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { validatePayoutAccount, type PayoutAccount } from '@/lib/profile/payout-account'

/** 정산 계좌 저장(0120) — 내 정보에서만. 계좌번호는 DB가 숫자만 남겨 암호화해 둔다 */
export async function savePayoutAccountAction(input: PayoutAccount): Promise<ActionResult> {
    const invalid = validatePayoutAccount(input)
    if (invalid) return { error: invalid }
    return callRpc(
        (s) => s.rpc('set_my_payout_account', { p_bank: input.bank.trim(), p_account_number: input.accountNumber.trim(), p_holder: input.holder.trim() }),
        '정산 계좌를 저장하지 못했습니다.',
    )
}

/** 정산 계좌 삭제 — 정산 중인 매칭에서도 곧바로 보이지 않게 된다 */
export async function deletePayoutAccountAction(): Promise<ActionResult> {
    return callRpc((s) => s.rpc('delete_my_payout_account'), '정산 계좌를 지우지 못했습니다.')
}
