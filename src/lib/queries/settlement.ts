import 'server-only'

import type { Payment, Settlement } from '@/lib/matches/settlement'
import { payProviderOf, type PayProvider, type PayoutHint } from '@/lib/profile/payout-account'
import { createClient } from '@/lib/supabase/server'

export type MatchSettlementData = {
    /** null = 아직 정산을 시작하지 않았다 */
    settlement: Settlement | null
    payments: Payment[]
    /** 받는 계좌의 가린 모양 — **정산 중이고 내가 참가 회원일 때만**(DB가 판정) */
    hint: PayoutHint | null
    /** 받는 사람이 송금 링크를 적어 두었으면 그 서비스(0140) — 조건은 `hint`와 같다. 주소는 오지 않는다(누를 때만) */
    payProvider: PayProvider | null
}

/** 매칭의 정산 한 벌 — 참가 회원이 아니면 RLS·RPC가 전부 비운다 */
export async function fetchMatchSettlement(matchId: string): Promise<MatchSettlementData> {
    const supabase = await createClient()
    const [{ data: s }, { data: pays }, { data: hint }, { data: provider }] = await Promise.all([
        supabase.from('match_settlements').select('payee_id, amount, started_at').eq('match_id', matchId).maybeSingle(),
        supabase.from('match_payments').select('id, user_id, name, amount, paid_at').eq('match_id', matchId).order('paid_at'),
        supabase.rpc('get_match_payout_hint', { p_match_id: matchId }).maybeSingle(),
        supabase.rpc('get_match_pay_provider', { p_match_id: matchId }),
    ])
    return {
        settlement: s ? { payeeId: s.payee_id, amount: s.amount, startedAt: s.started_at } : null,
        payments: (pays ?? []).map((p): Payment => ({
            id: p.id, userId: p.user_id ?? undefined, name: p.name, amount: p.amount, paidAt: p.paid_at,
        })),
        hint: hint ? { bank: hint.bank, holder: hint.holder, last4: hint.last4 } : null,
        payProvider: hint ? payProviderOf(provider) : null,
    }
}

/** 내 정산 계좌가 있나 — 호스트의 [정산 시작]을 열지, 「계좌를 먼저 등록하세요」를 보일지 */
export async function fetchMyPayoutHint(): Promise<PayoutHint | null> {
    const supabase = await createClient()
    const { data } = await supabase.rpc('get_my_payout_account').maybeSingle()
    return data ? { bank: data.bank, holder: data.holder, last4: data.account_number.slice(-4) } : null
}
