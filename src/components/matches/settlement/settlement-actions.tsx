'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { fieldMessageClass } from '@/components/common/field-class'
import { useActionRun } from '@/components/matches/use-action-run'
import { setPaymentAction, type PayerRef } from '@/lib/actions/settlement'
import { withHonorific } from '@/lib/profile/nickname'

/**
 * 참가자 표 「정산」 칸의 버튼들 — **받는 사람에게만** 그린다. 줄의 다른 버튼([내보내기])과 같은 높이(sm).
 * [정산 완료]는 묻지 않고 바로 표시한다(잘못 눌렀으면 [취소]로 되돌린다 — 입금 확인은 여러 번 누르는 일이다).
 * 상태는 둘뿐이다(0122) — 미정산 [정산 완료] ↔ 정산 완료 [취소].
 */
export function MarkPaidButton({ matchId, payer, name }: { matchId: string; payer: PayerRef; name: string }) {
    const run = useActionRun()
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    return (
        <span className="flex flex-col items-start gap-1">
            <ActionButton
                size="sm" variant="outline" disabled={pending} aria-busy={pending} aria-label={`${withHonorific(name)} 정산 완료`}
                onClick={() => startTransition(async () => setError(await run(() => setPaymentAction(matchId, payer, true))))}
            >
                {pending ? '표시하는 중...' : '정산 완료'}
            </ActionButton>
            {error && <span role="alert" className={fieldMessageClass('destructive')}>{error}</span>}
        </span>
    )
}

/** 정산 완료된 줄의 [취소] — 미정산으로 되돌린다(잘못 눌렀거나, 그 사람이 빠져야 할 때). 한 번 묻는다 — 댓글에 남는다 */
export function UnmarkPaidButton({ matchId, payer, name }: { matchId: string; payer: PayerRef; name: string }) {
    const run = useActionRun()
    return (
        <ConfirmButton
            size="sm" variant="outline" ariaLabel={`${withHonorific(name)} 정산 완료 취소`} confirmLabel="정산 완료 취소"
            title={`${withHonorific(name)}의 정산 완료를 취소할까요?`} description="미정산으로 돌아가고, 댓글에 「정산 완료 취소」 한 줄이 남습니다."
            onConfirm={() => run(() => setPaymentAction(matchId, payer, false))}
        >
            취소
        </ConfirmButton>
    )
}
