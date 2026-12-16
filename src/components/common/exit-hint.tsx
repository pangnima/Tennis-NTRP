'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { EXIT_ARM_MS, EXIT_HINT } from '@/lib/pwa/exit-guard'

/**
 * 「한 번 더 누르면 종료됩니다」 토스트(2초) — `ExitBackGuard`가 탭 뿌리의 첫 뒤로가기에 띄운다(12-15).
 * `hintKey`가 0이면 그리지 않는다. 두 번째로 부르면 `hintKey`가 바뀌어 노드를 새로 그린다 — 화면 읽기 프로그램이 다시 읽는다.
 */
export function useExitHint() {
    const [hintKey, setHintKey] = useState(0)
    const timer = useRef<number | null>(null)

    const showHint = useCallback(() => {
        setHintKey((key) => key + 1)
        if (timer.current) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => {
            timer.current = null
            setHintKey(0)
        }, EXIT_ARM_MS)
    }, [])

    useEffect(
        () => () => {
            if (timer.current) window.clearTimeout(timer.current)
        },
        [],
    )

    return { hintKey, showHint }
}

export function ExitHint({ hintKey }: { hintKey: number }) {
    if (!hintKey) return null
    return (
        <div
            key={hintKey}
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4 md:hidden"
        >
            <span className="rounded-full bg-popover px-4 py-2 text-body2 font-medium text-popover-foreground shadow-lg ring-1 ring-border">
                {EXIT_HINT}
            </span>
        </div>
    )
}
