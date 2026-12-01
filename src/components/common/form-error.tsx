import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/**
 * 폼의 오류 한 줄 — 서버가 거절한 이유를 제출 버튼 위에서 말한다(`role="alert"`로 화면 낭독기에도 닿는다).
 * 같은 클래스 묶음이 인증·내 정보 폼 여덟 곳에 복사돼 있던 것을 하나로(12-01). 내용이 없으면 그리지 않는다.
 */
export function FormError({ children, className }: { children?: ReactNode; className?: string }) {
    if (!children) return null
    return (
        <p role="alert" className={cn('rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2 text-body2 text-destructive break-keep', className)}>
            {children}
        </p>
    )
}
