import { CHIP_ATTENTION, CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { MarkPaidButton, UnmarkPaidButton } from '@/components/matches/settlement/settlement-actions'
import { TYPO } from '@/lib/design/tokens'
import type { SettlementLine } from '@/lib/matches/settlement'
import { cn } from '@/lib/utils'

const STATUS_CHIP: Record<SettlementLine['status'], { label: string; cls: string }> = {
    paid: { label: '정산 완료', cls: CHIP_NEUTRAL },
    due: { label: '미정산', cls: CHIP_ATTENTION },
}

/**
 * 참가자 줄의 「정산」 칸(0121·0122 — 정산은 따로 목록을 두지 않고 참가자 표가 말한다).
 * 낼 사람 = 상태 칩(미정산 ↔ 정산 완료), 받는 사람이 보면 그 옆에 [정산 완료] 또는 [취소].
 * `line`이 없으면 받는 사람 본인의 줄이다.
 */
export function SettlementCell({ matchId, line, isPayee }: { matchId: string; line: SettlementLine | undefined; isPayee: boolean }) {
    if (!line) return <span className={TYPO.caption}>받는 사람</span>
    const chip = STATUS_CHIP[line.status]
    const payer = line.userId ? { userId: line.userId } : { guestName: line.name }
    return (
        <>
            <span className={cn(chipClass(), chip.cls, 'shrink-0')}>{chip.label}</span>
            {isPayee && (line.status === 'paid'
                ? <UnmarkPaidButton matchId={matchId} payer={payer} name={line.name} />
                : <MarkPaidButton matchId={matchId} payer={payer} name={line.name} />)}
        </>
    )
}
