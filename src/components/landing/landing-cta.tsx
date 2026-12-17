import { Link } from '@/components/common/app-link'
import { ArrowUpRight } from 'lucide-react'

import { actionButtonClass } from '@/components/common/action-button-class'
import { cn } from '@/lib/utils'

/**
 * 랜딩의 두 입구 — [회원가입](채움) · [로그인](테두리). 처음 온 사람과 돌아온 회원이 **같은 자리에서** 갈린다
 * (옛 랜딩은 히어로에 회원가입만 있어 기존 회원이 상단의 작은 버튼을 찾아야 했다 — 12-10 오너 요청).
 * 좁은 화면에서는 둘이 폭을 반씩 나눠 한 줄에 선다.
 */
export function LandingCta({ className }: { className?: string }) {
    return (
        <div className={cn('flex gap-3', className)}>
            <Link href="/signup" className={actionButtonClass({ variant: 'solid', size: 'lg', className: 'flex-1 px-6 sm:flex-none' })}>
                회원가입
                <ArrowUpRight className="size-4" aria-hidden />
            </Link>
            <Link href="/login" className={actionButtonClass({ size: 'lg', className: 'flex-1 px-6 sm:flex-none' })}>
                로그인
            </Link>
        </div>
    )
}
