import 'server-only'

import type { Payment, Settlement } from '@/lib/matches/settlement'
import type { PayoutHint } from '@/lib/profile/payout-account'
import { createClient } from '@/lib/supabase/server'

export type MatchSettlementData = {
    /** null = 아직 정산을 시작하지 않았다 */
    settlement: Settlement | null
    payments: Payment[]
    /** 명단에 들어온 시각 — 열쇠는 회원 id 또는 `guest:<이름>`. 환불 뒤에 다시 들어온 사람을 가른다 */
    joinedAt: Record<string, string>
    /** 받는 계좌의 가린 모양 — **정산 중이고 내가 참가 회원일 때만**(DB가 판정) */
    hint: PayoutHint | null
}

/** 매칭의 정산 한 벌 — 참가 회원이 아니면 RLS·RPC가 전부 비운다 */
export async function fetchMatchSettlement(matchId: string): Promise<MatchSettlementData> {
    const supabase = await createClient()
    const [{ data: s }, { data: pays }, { data: members }, { data: guests }, { data: hint }] = await Promise.all([
        supabase.from('match_settlements').select('payee_id, amount, started_at, closed_at').eq('match_id', matchId).maybeSingle(),
        supabase.from('match_payments').select('id, user_id, name, amount, paid_at, refunded_at').eq('match_id', matchId).order('paid_at'),
        supabase.from('match_members').select('user_id, joined_at').eq('match_id', matchId),
        supabase.from('match_guests').select('name, created_at').eq('match_id', matchId),
        supabase.rpc('get_match_payout_hint', { p_match_id: matchId }).maybeSingle(),
    ])
    const joinedAt: Record<string, string> = {}
    for (const m of members ?? []) joinedAt[m.user_id] = m.joined_at
    for (const g of guests ?? []) joinedAt[`guest:${g.name}`] = g.created_at
    return {
        settlement: s ? { payeeId: s.payee_id, amount: s.amount, startedAt: s.started_at, closedAt: s.closed_at ?? undefined } : null,
        payments: (pays ?? []).map((p): Payment => ({
            id: p.id, userId: p.user_id ?? undefined, name: p.name, amount: p.amount, paidAt: p.paid_at, refundedAt: p.refunded_at ?? undefined,
        })),
        joinedAt,
        hint: hint ? { bank: hint.bank, holder: hint.holder, last4: hint.last4 } : null,
    }
}

/** 내 정산 계좌가 있나 — 호스트의 [정산 시작]을 열지, 「계좌를 먼저 등록하세요」를 보일지 */
export async function fetchMyPayoutHint(): Promise<PayoutHint | null> {
    const supabase = await createClient()
    const { data } = await supabase.rpc('get_my_payout_account').maybeSingle()
    return data ? { bank: data.bank, holder: data.holder, last4: data.account_number.slice(-4) } : null
}
