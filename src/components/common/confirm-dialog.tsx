'use client'

import { reachableMessage } from '@/lib/feedback/reachable'
import { useState, useTransition, type ReactNode, type RefObject } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { fieldMessageClass } from '@/components/common/field-class'
import {
    AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { FORM_ACTION_ROW, FORM_CANCEL, FORM_SUBMIT, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

export type ConfirmDialogProps = {
    open: boolean
    onOpenChange: (open: boolean) => void
    title: string
    description?: ReactNode
    confirmLabel: string
    /** 삭제처럼 되돌릴 수 없으면 destructive — 확인 버튼이 빨강 채움이 된다 */
    tone?: 'default' | 'destructive'
    /** 에러 문구를 돌려주면 팝업을 연 채 보여 주고, null이면 닫는다 */
    onConfirm: () => Promise<string | null>
    /**
     * 닫힌 뒤 포커스가 돌아갈 곳 — 버튼이 연 팝업은 그 버튼으로 저절로 돌아오지만, **메뉴 항목이 연 팝업**은
     * 돌아갈 항목이 이미 사라져 포커스가 문서 맨 앞으로 떨어진다. 그때 메뉴의 트리거를 넘긴다
     */
    finalFocus?: RefObject<HTMLElement | null>
}

/**
 * 확인 팝업의 몸 — 여닫기를 밖에서 쥔다(controlled). 버튼이 여는 흔한 경우는 `ConfirmButton`이 감싸 쓰고,
 * **메뉴 항목이 여는 경우**(이름 메뉴의 「차단하기」)는 메뉴가 닫혀도 팝업이 살아 있어야 해 이것을 직접 쓴다.
 * 두 버튼은 `ActionButton` lg(손가락으로 누르는 결정), 순서는 주 행동 왼쪽 · 취소 오른쪽(docs/design-system.md §7).
 */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, tone = 'default', onConfirm, finalFocus }: ConfirmDialogProps) {
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    // 다시 열 때 지난 오류를 지운다 — 여는 손이 밖에 있어(버튼·메뉴 항목) 렌더 중에 맞춘다(effect면 한 프레임 낡은 오류가 보인다)
    const [wasOpen, setWasOpen] = useState(open)
    if (wasOpen !== open) {
        setWasOpen(open)
        if (open) setError(null)
    }

    function confirm() {
        startTransition(async () => {
            // 닿지 못해도(연결 끊김) 팝업이 오류 화면으로 바뀌지 않고 이 자리에서 말한다
            const result = await reachableMessage(onConfirm)
            setError(result)
            if (!result) onOpenChange(false)
        })
    }

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent finalFocus={finalFocus}>
                <AlertDialogHeader>
                    <AlertDialogTitle className={cn(TYPO.h4, 'break-keep wrap-anywhere')}>{title}</AlertDialogTitle>
                    {description && <AlertDialogDescription className={cn(TYPO.body2Muted, 'break-keep wrap-anywhere')}>{description}</AlertDialogDescription>}
                </AlertDialogHeader>
                {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
                <div className={FORM_ACTION_ROW}>
                    <ActionButton
                        size="lg" variant={tone === 'destructive' ? 'dangerFill' : 'solid'} className={FORM_SUBMIT}
                        disabled={isPending} onClick={confirm}
                    >
                        {isPending ? '처리 중...' : confirmLabel}
                    </ActionButton>
                    <ActionButton size="lg" className={FORM_CANCEL} disabled={isPending} onClick={() => onOpenChange(false)}>취소</ActionButton>
                </div>
            </AlertDialogContent>
        </AlertDialog>
    )
}
