import Link from 'next/link'

import { LoginForm } from '@/components/auth/login-form'
import { LoginHero } from '@/components/auth/login-hero'
import { SocialLoginButtons } from '@/components/auth/social-login-buttons'
import { BrandLogo } from '@/components/common/brand-logo'
import { FormError } from '@/components/common/form-error'
import { Notice } from '@/components/common/notice'
import { mapAuthQueryError, mapAuthQueryNotice } from '@/lib/auth/auth-error-messages'
import { readRequestBrowser } from '@/lib/auth/request-browser'
import { isSafeNext } from '@/lib/auth/safe-next'
import { TYPO } from '@/lib/design/tokens'

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ next?: string; error?: string; notice?: string }>
}) {
    const { next, error, notice } = await searchParams
    // 오픈 리다이렉트 방지: 내부 경로만 폼으로 전달
    const safeNext = isSafeNext(next) ? next : undefined
    const browser = await readRequestBrowser(safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : '/login')
    // 폼 밖에서 온 신호 둘 — 오류(소셜 콜백 실패·탈퇴 계정)와 안내(방금 끝난 재설정·탈퇴)
    const errorMessage = mapAuthQueryError(error)
    const noticeMessage = mapAuthQueryNotice(notice)

    return (
        <div className="grid h-full w-full lg:grid-cols-2">
            <LoginHero />

            {/* 스크롤 그릇과 가운데 정렬 그릇을 나눈다 — 한 그릇에 두면 화면이 낮을 때 위쪽이 스크롤로도 닿지 않는다(RS-3) */}
            <div className="overflow-y-auto bg-background">
                <div className="flex min-h-full items-center justify-center px-6 py-10 lg:justify-start lg:pl-16 xl:pl-24">
                <div className="w-full max-w-sm">
                    {/* 모바일에는 왼쪽 패널이 없다 — 로고(랜딩으로 가는 길)를 여기서 보인다 */}
                    <Link href="/" className="mb-10 inline-flex text-foreground lg:hidden" aria-label="BASELINE 홈">
                        <BrandLogo size="md" />
                    </Link>
                    <p className={TYPO.eyebrow}>WELCOME BACK</p>
                    <h1 className={`${TYPO.h2} mt-2`}>다시 만나서 반가워요</h1>

                    <div className="mt-8 space-y-5">
                        {noticeMessage && <Notice variant="inline" tone="win">{noticeMessage}</Notice>}
                        <FormError>{errorMessage}</FormError>
                        <LoginForm
                            next={safeNext}
                            social={<SocialLoginButtons next={safeNext} inApp={browser.inApp} currentUrl={browser.currentUrl} />}
                        />
                    </div>
                </div>
                </div>
            </div>
        </div>
    )
}
