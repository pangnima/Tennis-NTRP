'use client'

import { useState } from 'react'

import { fieldClass } from '@/components/common/field-class'
import { ntrpText, parseNtrpText } from '@/lib/bracket/text'
import { cn } from '@/lib/utils'

type Props = { value: number | undefined; onChange: (value: number | undefined) => void; label: string }

/**
 * NTRP 칸(선택) — 1.0~7.0. 치는 동안의 글자(「3.」)는 이 칸이 쥐고, **읽을 수 있는 값일 때만** 밖으로 올린다.
 * 범위 밖이면 테두리로 알리고, 칸을 떠나면 마지막으로 받은 값으로 돌아간다. 빈 칸은 「안 적음」이다.
 */
export function BracketNtrpInput({ value, onChange, label }: Props) {
    const [text, setText] = useState(ntrpText(value))
    const invalid = parseNtrpText(text) === null
    return (
        <input
            aria-label={label} aria-invalid={invalid} placeholder="NTRP" inputMode="decimal" autoComplete="off" maxLength={4}
            className={fieldClass({ size: 'md', className: cn('w-18 shrink-0 px-2', invalid && 'border-destructive') })}
            value={text}
            onChange={(e) => {
                setText(e.target.value)
                const parsed = parseNtrpText(e.target.value)
                if (parsed !== null) onChange(parsed)
            }}
            onBlur={() => setText(ntrpText(value))}
        />
    )
}
