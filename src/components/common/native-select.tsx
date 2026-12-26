import type { SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'

import { fieldClass, type FieldSize } from '@/components/common/field-class'
import { cn } from '@/lib/utils'

type NativeSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & {
    /** 칸 단계(`field-class.ts`) — lg 44(폼) · md 36(표 · 패널) */
    size?: FieldSize
    /** 좁은 칸(보드 카드의 선수 자리) — 화살표 자리를 조금 줄인다 */
    compact?: boolean
    /** 그릇(폭을 정하는 쪽)의 클래스 — 「w-28」처럼 */
    wrapClassName?: string
}

/**
 * **네이티브 셀렉트의 한 모양**(12-26) — 기기의 선택 창을 그대로 쓰되(모바일에서 가장 고르기 쉽다) 겉은 칸 규칙을 따른다.
 * 브라우저 기본 화살표는 기기마다 모양 · 자리가 달라 지우고(`appearance-none`) 오른쪽에 같은 화살표 하나를 얹는다.
 * 화살표는 누름을 가로채지 않는다(`pointer-events-none`) — 칸 어디를 눌러도 선택 창이 열린다.
 * 폭은 그릇(`wrapClassName`)이 정하고 셀렉트는 그릇을 채운다.
 */
export function NativeSelect({ size = 'lg', compact = false, wrapClassName, className, children, ...props }: NativeSelectProps) {
    return (
        <span className={cn('relative block min-w-0', wrapClassName)}>
            <select {...props} className={fieldClass({ size, className: cn('appearance-none truncate', compact ? 'pr-7' : 'pr-8', className) })}>
                {children}
            </select>
            <ChevronDown aria-hidden className={cn('pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground', compact ? 'right-2' : 'right-2.5')} />
        </span>
    )
}
