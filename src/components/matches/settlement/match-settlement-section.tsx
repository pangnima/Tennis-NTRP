import { ActionButton } from '@/components/common/action-button'
import { PayoutCopyButton } from '@/components/matches/settlement/payout-copy-button'
import { SettlementCloseButton } from '@/components/matches/settlement/settlement-actions'
import { SettlementLines } from '@/components/matches/settlement/settlement-lines'
import { SettlementStartButton } from '@/components/matches/settlement/settlement-start-button'
import { CARD_BASE, LIST_CARD, TYPO } from '@/lib/design/tokens'
import { formatWon } from '@/lib/matches/fee'
import { formatSettlementProgress, type Settlement, type SettlementSummary } from '@/lib/matches/settlement'
import { formatPayoutHint, type PayoutHint } from '@/lib/profile/payout-account'
import { cn } from '@/lib/utils'

type Props = {
    matchId: string
    settlement: Settlement | null
    summary: SettlementSummary
    /** 받는 계좌의 가린 모양 — 정산 중일 때만 온다(DB 판정) */
    hint: PayoutHint | null
    /** 보는 사람이 받는 사람(지금은 호스트)인가 — 버튼은 이 사람에게만 */
    isPayee: boolean
    isHost: boolean
    /** 호스트 본인의 정산 계좌(가린 모양) — 없으면 [정산 시작] 대신 등록 안내 */
    myAccount: PayoutHint | null
    /** [정산 시작]에 미리 채울 금액(코트비 ÷ 지금 인원) */
    defaultAmount: number | null
}

/**
 * 매칭 상세의 「정산」(0121) — 참가 회원만 본다. 시작 전에는 호스트에게만 [정산 시작]이 보이고,
 * 시작하면 모두에게: 1인당 금액 · 「3/5명 정산 완료」 → 받는 계좌(가린 모양 + [계좌 복사], 정산 중에만) →
 * 한 줄에 한 사람(이름 │ 상태 │ 받는 사람의 버튼) → 「환불할 사람」(낸 뒤 명단에서 빠진 사람).
 * 정산은 매칭 상태가 아니다 — 확정된 매칭에서도 그대로 한다.
 */
export function MatchSettlementSection({ matchId, settlement, summary, hint, isPayee, isHost, myAccount, defaultAmount }: Props) {
    if (!settlement) {
        if (!isHost) return null
        return (
            <section id="settlement" className="scroll-mt-4 space-y-3">
                <h2 className={TYPO.h3}>정산</h2>
                <div className={cn(CARD_BASE, 'flex flex-wrap items-center justify-between gap-3 p-4')}>
                    <p className={cn(TYPO.body2Muted, 'min-w-0 flex-1 basis-60 break-keep')}>
                        {myAccount
                            ? '정산을 시작하면 1인당 금액과 내 계좌가 참가 회원에게 보이고, 누가 냈는지 여기서 표시합니다.'
                            : '코트비를 받으려면 내 정보에 정산 계좌를 먼저 등록해 주세요. 계좌는 정산을 시작한 매칭의 참가 회원에게만 보입니다.'}
                    </p>
                    {myAccount
                        ? <SettlementStartButton matchId={matchId} label="정산 시작" initialAmount={defaultAmount} accountLine={formatPayoutHint(myAccount)} />
                        : <ActionButton href="/profile/settings" size="sm">정산 계좌 등록</ActionButton>}
                </div>
            </section>
        )
    }

    const closed = !!settlement.closedAt
    const amountText = formatWon(settlement.amount)
    return (
        <section id="settlement" className="scroll-mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h2 className={TYPO.h3}>정산 <span className={TYPO.body2Muted}>1인당 {amountText} · {formatSettlementProgress(summary)}</span></h2>
                {isPayee && (
                    <div className="flex items-center gap-2">
                        {myAccount && (
                            <SettlementStartButton
                                matchId={matchId} label={closed ? '다시 열기' : '금액 변경'} initialAmount={settlement.amount}
                                accountLine={formatPayoutHint(myAccount)} restart
                            />
                        )}
                        {!closed && <SettlementCloseButton matchId={matchId} />}
                    </div>
                )}
            </div>

            <div className={LIST_CARD}>
                {hint ? (
                    <div className="flex items-start justify-between gap-3 p-4">
                        <div className="min-w-0">
                            <p className={TYPO.label}>받는 계좌</p>
                            <p className={cn(TYPO.body2Strong, 'break-keep')}>{formatPayoutHint(hint)}</p>
                        </div>
                        <PayoutCopyButton matchId={matchId} amountText={amountText} />
                    </div>
                ) : (
                    <p className={cn(TYPO.body2Muted, 'p-4 break-keep')}>
                        {closed ? '정산이 마감되어 계좌가 보이지 않습니다.'
                            : summary.dueCount === 0 ? '모두 정산을 마쳐 계좌가 보이지 않습니다.'
                                : '받는 계좌를 볼 수 없습니다. 매칭이 끝나고 7일이 지났거나 호스트가 계좌를 지웠습니다.'}
                    </p>
                )}
                <SettlementLines matchId={matchId} summary={summary} isPayee={isPayee} />
            </div>
        </section>
    )
}
