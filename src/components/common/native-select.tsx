import type { ReactNode, SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'

import { fieldClass, type FieldSize } from '@/components/common/field-class'
import { cn } from '@/lib/utils'

type NativeSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & {
    /** 칸 단계(`field-class.ts`) — lg 44(폼) · md 36(표 · 패널) */
    size?: FieldSize
    /** 좁은 칸(보드 카드의 선수 자리 — 390px에서 83px) — 화살표와 그 자리를 줄여 이름이 한 글자라도 더 보이게 한다 */
    compact?: boolean
    /**
     * 고른 값의 글자를 **두 줄까지** 따로 그린다(12-27 — 보드 카드의 선수 자리). 네이티브 셀렉트는 한 줄만 그려 83px 칸에서 이름이 잘렸다.
     * 셀렉트의 글자는 투명해지고 이 글자가 그 위에 선다 — 값 · 누름 · 기기의 선택 창 · 읽는 말(스크린리더)은 셀렉트 그대로다.
     */
    display?: ReactNode
    /** 그릇(폭을 정하는 쪽)의 클래스 — 「w-28」처럼 */
    wrapClassName?: string
}

/**
 * **네이티브 셀렉트의 한 모양**(12-26) — 기기의 선택 창을 그대로 쓰되(모바일에서 가장 고르기 쉽다) 겉은 칸 규칙을 따른다.
 * 브라우저 기본 화살표는 기기마다 모양 · 자리가 달라 지우고(`appearance-none`) 오른쪽에 같은 화살표 하나를 얹는다.
 * 화살표는 누름을 가로채지 않는다(`pointer-events-none`) — 칸 어디를 눌러도 선택 창이 열린다.
 * 폭은 그릇(`wrapClassName`)이 정하고 셀렉트는 그릇을 채운다.
 *
 * `display`를 주면 닫힌 칸의 글자만 겹친 글자(12px · 두 줄)가 대신 그린다. 펼친 목록의 글자는 기본색으로 되돌린다
 * (`option`은 셀렉트의 글자색을 물려받는다 — 그대로 두면 PC 크롬의 목록이 비어 보인다).
 */
export function NativeSelect({ size = 'lg', compact = false, display, wrapClassName, className, children, ...props }: NativeSelectProps) {
    const layered = display != null
    return (
        <span className={cn('relative block min-w-0', wrapClassName)}>
            <select {...props} className={fieldClass({ size, className: cn('appearance-none truncate', compact ? 'pr-6' : 'pr-8', className, layered && 'peer text-transparent [&_optgroup]:text-foreground [&_option]:text-foreground') })}>
                {children}
            </select>
            {layered && (
                <span aria-hidden className={cn('pointer-events-none absolute inset-y-0 flex items-center text-foreground', 'peer-disabled:opacity-50', compact ? 'left-1.5 right-5' : 'left-3 right-8')}>
                    <span className="line-clamp-2 text-caption leading-tight wrap-anywhere">{display}</span>
                </span>
            )}
            <ChevronDown aria-hidden className={cn('pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground', compact ? 'right-1.5 size-3.5' : 'right-2.5 size-4')} />
        </span>
    )
}
