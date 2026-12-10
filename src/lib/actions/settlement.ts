'use server'

import { callRpc, LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { gameErrorMessage } from '@/lib/games/errors'
import { validateSettlementAmount } from '@/lib/matches/settlement'
import type { PayoutAccount } from '@/lib/profile/payout-account'
import { createClient } from '@/lib/supabase/server'

/** [정산 시작]·[금액 변경]·마감한 정산 다시 열기 — 같은 문이다(호스트만). 내 정산 계좌가 있어야 한다 */
export async function startSettlementAction(matchId: string, amount: number | undefined): Promise<ActionResult> {
    const invalid = validateSettlementAmount(amount)
    if (invalid || amount === undefined) return { error: invalid ?? '1인당 금액을 적어 주세요.' }
    return callRpc((s) => s.rpc('start_match_settlement', { p_match_id: matchId, p_amount: amount }), '정산을 시작하지 못했습니다.')
}

/** [정산 마감] — 받는 계좌가 곧바로 닫힌다. 표시는 그 뒤에도 고칠 수 있다 */
export async function closeSettlementAction(matchId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('close_match_settlement', { p_match_id: matchId }), '정산을 마감하지 못했습니다.')
}

/** 낼 사람 — 회원이면 id, 명단의 비회원이면 이름 */
export type PayerRef = { userId: string } | { guestName: string }

/** [정산 완료] / 취소 — 받는 사람만. 댓글에 한 줄이 남고, 회원에게는 알림이 간다 */
export async function setPaymentAction(matchId: string, payer: PayerRef, paid: boolean): Promise<ActionResult> {
    return callRpc(
        (s) => s.rpc('set_match_payment', {
            p_match_id: matchId, p_paid: paid,
            p_user_id: 'userId' in payer ? payer.userId : null,
            p_guest_name: 'guestName' in payer ? payer.guestName : null,
        }),
        paid ? '정산 완료로 표시하지 못했습니다.' : '취소하지 못했습니다.',
    )
}

/** [환불 완료] — 받는 사람만 */
export async function refundPaymentAction(paymentId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('refund_match_payment', { p_payment_id: paymentId }), '환불 완료로 표시하지 못했습니다.')
}

/**
 * [계좌 복사] — 전체 계좌번호는 이때만 받는다(페이지 HTML에 싣지 않는다). 참가 회원이고 정산 중일 때만 DB가 준다.
 * 읽기라 화면을 다시 그리지 않는다.
 */
export async function getPayoutAccountAction(matchId: string): Promise<ActionResult & { account?: PayoutAccount }> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { data, error } = await supabase.rpc('get_match_payout_account', { p_match_id: matchId }).maybeSingle()
    if (error) return { error: gameErrorMessage(error.message, '계좌를 불러오지 못했습니다.') }
    if (!data) return { error: '정산이 끝나 계좌를 볼 수 없습니다. 새로고침해 주세요.' }
    return { error: null, account: { bank: data.bank, accountNumber: data.account_number, holder: data.holder } }
}
