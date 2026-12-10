'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { fieldMessageClass } from '@/components/common/field-class'
import { useActionRun } from '@/components/matches/use-action-run'
import { closeSettlementAction, refundPaymentAction, setPaymentAction, type PayerRef } from '@/lib/actions/settlement'

/**
 * 정산 목록의 버튼들 — **받는 사람에게만** 그린다.
 * [정산 완료]는 묻지 않고 바로 표시한다(잘못 눌렀으면 [취소]로 되돌린다 — 입금 확인은 여러 번 누르는 일이다).
 * 되돌리거나 돈이 돌아간 것을 적는 [취소]·[환불 완료]는 한 번 묻는다(댓글에 남고 알림이 간다).
 */
export function MarkPaidButton({ matchId, payer, name }: { matchId: string; payer: PayerRef; name: string }) {
    const run = useActionRun()
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    return (
        <span className="flex flex-col items-end gap-1">
            <ActionButton
                size="sm" variant="outline" disabled={pending} aria-label={`${name}님 정산 완료`}
                onClick={() => startTransition(async () => setError(await run(() => setPaymentAction(matchId, payer, true))))}
            >
                {pending ? '표시하는 중...' : '정산 완료'}
            </ActionButton>
            {error && <span role="alert" className={fieldMessageClass('destructive')}>{error}</span>}
        </span>
    )
}

/** 정산 완료된 줄 — [환불 완료](돈을 돌려줬다) · [취소](잘못 눌렀다) */
export function PaidActions({ matchId, payer, paymentId, name }: { matchId: string; payer: PayerRef; paymentId: string; name: string }) {
    const run = useActionRun()
    return (
        <span className="flex items-center gap-1">
            <RefundButton paymentId={paymentId} name={name} size="xs" />
            <ConfirmButton
                size="xs" variant="ghost" ariaLabel={`${name}님 정산 완료 취소`} confirmLabel="정산 완료 취소"
                title={`${name}님의 정산 완료를 취소할까요?`} description="잘못 표시했을 때 씁니다. 댓글에 「정산 완료 취소」 한 줄이 남습니다."
                onConfirm={() => run(() => setPaymentAction(matchId, payer, false))}
            >
                취소
            </ConfirmButton>
        </span>
    )
}

/** [환불 완료] — 낸 사람에게 돈을 돌려줬다는 표시. 댓글에 남고 그 회원에게 알림이 간다 */
export function RefundButton({ paymentId, name, size = 'sm' }: { paymentId: string; name: string; size?: 'xs' | 'sm' }) {
    const run = useActionRun()
    return (
        <ConfirmButton
            size={size} variant={size === 'sm' ? 'outline' : 'ghost'} ariaLabel={`${name}님 환불 완료`} confirmLabel="환불 완료"
            title={`${name}님에게 환불했나요?`} description="댓글에 「환불 완료」 한 줄이 남고, 회원이면 알림이 갑니다. 되돌릴 수 없습니다."
            onConfirm={() => run(() => refundPaymentAction(paymentId))}
        >
            환불 완료
        </ConfirmButton>
    )
}

/** [정산 마감] — 받는 계좌가 곧바로 닫힌다 */
export function SettlementCloseButton({ matchId }: { matchId: string }) {
    const run = useActionRun()
    return (
        <ConfirmButton
            size="sm" variant="outline" confirmLabel="정산 마감" title="정산을 마감할까요?"
            description="참가자에게 내 계좌가 더 이상 보이지 않습니다. 정산 완료 표시는 마감 뒤에도 고칠 수 있고, 다시 열 수도 있습니다."
            onConfirm={() => run(() => closeSettlementAction(matchId))}
        >
            정산 마감
        </ConfirmButton>
    )
}
