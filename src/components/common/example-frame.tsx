import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

type Props = {
    /** 화면 낭독기가 읽는 한 줄 — 안쪽은 `inert`라 읽히지 않는다 */
    label: string
    /** 안쪽 그릇의 클래스(높이 자르기·여백·면) */
    className?: string
    children: ReactNode
}

/**
 * **예시 조각** — 실제 화면 컴포넌트를 예시 값으로 그린 창(캡처가 아니라 화면이 바뀌면 따라온다).
 * `inert`가 클릭·포커스·접근성 트리를 끊고, sr-only 한 줄이 설명을 맡는다. 틀은 놓이는 자리가 갖는다:
 * 랜딩 타일 · 가이드 절 · 기록 0건인 회원의 `ExamplePanel`(「예시」 칩이 거기 있다).
 */
export function ExampleFrame({ label, className, children }: Props) {
    return (
        <>
            <p className="sr-only">{label}</p>
            <div inert aria-hidden className={cn('pointer-events-none select-none overflow-hidden', className)}>
                {children}
            </div>
        </>
    )
}
