'use client'

import { useState } from 'react'

import { fieldClass } from '@/components/common/field-class'
import { ntrpText, parseNtrpText } from '@/lib/bracket/text'
import { cn } from '@/lib/utils'

type Props = { value: number | undefined; onChange: (value: number | undefined) => void; label: string }

/**
 * NTRP 칸(선택) — 1.0~7.0. 치는 동안의 글자는 이 칸이 쥐고, **칸을 떠날 때(또는 Enter)** 읽을 수 있는 값이면 밖으로 올린다.
 * 치는 도중에 올리지 않는다: 「35」를 치면 첫 글자 3이 먼저 들어가 칸을 떠날 때 **치지 않은 「3.0」**이 남았다(12-24 점검).
 * 범위 밖이면 테두리로 알리고, 떠나면 **들어올 때의 값**으로 돌아간다. 빈 칸은 「안 적음」이다.
 * 밖에서 값이 바뀌면(다른 탭 · [전체 지우기]) 따라간다.
 */
export function BracketNtrpInput({ value, onChange, label }: Props) {
    const [text, setText] = useState(ntrpText(value))
    const [seen, setSeen] = useState(value)
    if (seen !== value) {
        setSeen(value)
        setText(ntrpText(value))
    }
    const invalid = parseNtrpText(text) === null

    function commit() {
        const parsed = parseNtrpText(text)
        if (parsed === null) return setText(ntrpText(value))
        setText(ntrpText(parsed))
        if (parsed !== value) onChange(parsed)
    }

    return (
        <input
            aria-label={label} aria-invalid={invalid} placeholder="NTRP" inputMode="decimal" autoComplete="off" maxLength={4}
            className={fieldClass({ size: 'md', className: cn('w-18 shrink-0 px-2', invalid && 'border-destructive') })}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') commit() }}
        />
    )
}
