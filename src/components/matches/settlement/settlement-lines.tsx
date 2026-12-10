import { CHIP_ATTENTION, CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { MarkPaidButton, PaidActions, RefundButton } from '@/components/matches/settlement/settlement-actions'
import { TYPO } from '@/lib/design/tokens'
import { formatWon } from '@/lib/matches/fee'
import type { SettlementLine, SettlementSummary } from '@/lib/matches/settlement'
import { cn } from '@/lib/utils'

const STATUS_CHIP: Record<SettlementLine['status'], { label: string; cls: string }> = {
    paid: { label: '정산 완료', cls: CHIP_NEUTRAL },
    due: { label: '미정산', cls: CHIP_ATTENTION },
    refunded: { label: '환불 완료', cls: CHIP_NEUTRAL },
}
const ROW = 'flex min-h-14 items-center gap-3 px-4 py-2'

/**
 * 정산 목록 — 한 줄에 한 사람(이름 │ 상태 칩 │ 받는 사람의 버튼), 그 아래 「환불할 사람」(낸 뒤 명단에서 빠진 사람).
 * 버튼은 받는 사람(`isPayee`)에게만 그린다 — 남에게는 현황만 보인다. 조각 둘은 `LIST_CARD`의 자식이라 구분선은 카드가 긋는다.
 */
export function SettlementLines({ matchId, summary, isPayee }: { matchId: string; summary: SettlementSummary; isPayee: boolean }) {
    return (
        <>
            <ul className="divide-y divide-border">
                {summary.lines.map((line) => {
                    const payer = line.userId ? { userId: line.userId } : { guestName: line.name }
                    const chip = STATUS_CHIP[line.status]
                    return (
                        <li key={line.key} className={ROW}>
                            <span className={cn(TYPO.body2Strong, 'min-w-0 flex-1 truncate')}>
                                {line.name}{line.isGuest && <span className={cn(TYPO.caption, 'ml-1.5 font-normal')}>비회원</span>}
                            </span>
                            <span className={cn(chipClass(), chip.cls, 'shrink-0')}>{chip.label}</span>
                            {isPayee && (
                                <span className="flex shrink-0 justify-end">
                                    {line.status === 'paid' && line.paymentId
                                        ? <PaidActions matchId={matchId} payer={payer} paymentId={line.paymentId} name={line.name} />
                                        : <MarkPaidButton matchId={matchId} payer={payer} name={line.name} />}
                                </span>
                            )}
                        </li>
                    )
                })}
                {summary.lines.length === 0 && <li className={cn(TYPO.body2Muted, 'p-4')}>아직 낼 사람이 없습니다.</li>}
            </ul>
            {summary.refundDue.length > 0 && (
                <div>
                    <h3 className={cn(TYPO.body2Strong, 'bg-muted/40 px-4 py-2.5')}>
                        환불할 사람 <span className={TYPO.caption}>낸 뒤 명단에서 빠졌습니다</span>
                    </h3>
                    <ul className="divide-y divide-border">
                        {summary.refundDue.map((p) => (
                            <li key={p.id} className={ROW}>
                                <span className={cn(TYPO.body2Strong, 'min-w-0 flex-1 truncate')}>{p.name}</span>
                                <span className={cn(TYPO.body2, 'shrink-0')}>{formatWon(p.amount)}</span>
                                {isPayee && <RefundButton paymentId={p.id} name={p.name} />}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </>
    )
}
