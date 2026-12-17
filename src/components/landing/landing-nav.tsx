import { Link } from '@/components/common/app-link'

import { actionButtonClass } from '@/components/common/action-button-class'
import { BrandLogo } from '@/components/common/brand-logo'

/**
 * 랜딩 상단 — 정적. 로고 / 사용 가이드 · [회원가입]. 로그인은 바로 아래 줄의 로그인 타일이 맡는다
 * (좁은 화면에서도 히어로 바로 아래다). 채움 버튼은 두지 않는다 — 첫 화면에서 눌러야 할 것은 로그인 타일의 [로그인]이다.
 * 미들웨어가 로그인 상태의 `/`를 홈으로 보내므로 로그인 분기 UI는 없다.
 */
export function LandingNav() {
    return (
        <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 lg:px-6 lg:py-4">
            <Link href="/" aria-label="홈">
                <BrandLogo />
            </Link>
            <nav aria-label="바로 가기" className="flex items-center gap-1.5">
                <Link href="/guide" className={actionButtonClass({ variant: 'ghost', size: 'md', className: 'text-foreground' })}>
                    사용 가이드
                </Link>
                <Link href="/signup" className={actionButtonClass({ size: 'md' })}>
                    회원가입
                </Link>
            </nav>
        </header>
    )
}
