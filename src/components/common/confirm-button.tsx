'use client'

import { useState, type ReactNode } from 'react'

import { ActionButton } from '@/components/common/action-button'
import type { ActionSize, ActionVariant } from '@/components/common/action-button-class'
import { ConfirmDialog, type ConfirmDialogProps } from '@/components/common/confirm-dialog'

type Props = Pick<ConfirmDialogProps, 'title' | 'description' | 'confirmLabel' | 'tone' | 'onConfirm'> & {
    /** 트리거 버튼의 내용 */
    children: ReactNode
    /** 트리거의 단계와 모양 — 놓인 자리가 정한다(행 안이면 sm, 행동 줄이면 md) */
    size?: ActionSize
    variant?: ActionVariant
    /** 같은 글자 버튼이 줄마다 반복될 때 무엇을 하는지 읽어 주는 말(예: 「2게임 삭제」). 트리거는 언제나 글자다 */
    ariaLabel?: string
    className?: string
    /** 아직 누를 수 없을 때(고른 것이 없음 등) — 트리거만 막는다 */
    disabled?: boolean
}

/**
 * 확인을 한 번 묻는 버튼 — 네이티브 `confirm()`의 자리. 브라우저 기본 창은 문구를 꾸밀 수 없고 모바일에서
 * 화면 맥락을 가리며, 실패했을 때 이유를 그 자리에 보여 줄 수 없다.
 * 트리거(`ActionButton`) + 팝업의 몸(`ConfirmDialog`)이다 — 버튼이 아닌 것(메뉴 항목)이 여는 팝업은 `ConfirmDialog`를 직접 쓴다.
 */
export function ConfirmButton({ children, size = 'md', variant = 'outline', ariaLabel, className, disabled, ...dialog }: Props) {
    const [open, setOpen] = useState(false)
    return (
        <>
            <ActionButton size={size} variant={variant} aria-label={ariaLabel} className={className} disabled={disabled} onClick={() => setOpen(true)}>
                {children}
            </ActionButton>
            <ConfirmDialog open={open} onOpenChange={setOpen} {...dialog} />
        </>
    )
}
