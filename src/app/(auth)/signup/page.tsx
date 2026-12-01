import Link from 'next/link'
import { AuthDivider } from '@/components/auth/auth-divider'
import { SignupForm } from '@/components/auth/signup-form'
import { SocialLoginButtons } from '@/components/auth/social-login-buttons'
import { BrandLogo } from '@/components/common/brand-logo'
import { readRequestBrowser } from '@/lib/auth/request-browser'
import { isSafeNext } from '@/lib/auth/safe-next'

/**
 * `?next=` — 가입한 뒤 돌아갈 내부 경로(0108). 초대 링크로 온 사람이 가입해도 초대가 끊기지 않게 폼·소셜 버튼·로그인 링크가
 * 같은 값을 들고 간다(로그인 화면과 같은 규칙 — 내부 경로만).
 *
 * 소셜 버튼이 **폼 위**다(12-01) — 소셜로 가입할 사람이 긴 폼을 다 지나야 버튼을 찾았다.
 */
export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
    const { next } = await searchParams
    const safeNext = isSafeNext(next) ? next : undefined
    const query = safeNext ? `?next=${encodeURIComponent(safeNext)}` : ''
    const browser = await readRequestBrowser(`/signup${query}`)
    return (
        <div className="h-full overflow-y-auto">
            <div className="min-h-full flex items-center justify-center px-6 py-10">
                <div className="w-full max-w-md">
                    <Link href="/" className="inline-flex mb-10 text-foreground" aria-label="BASELINE 홈">
                        <BrandLogo size="md" />
                    </Link>

                    <div className="mb-8">
                        <h1 className="text-h2 font-bold text-foreground">계정 만들기</h1>
                        <p className="mt-1.5 text-body2 text-muted-foreground">
                            이미 계정이 있으신가요?{' '}
                            <Link href={`/login${query}`} className="text-foreground hover:text-primary underline underline-offset-2 transition-colors">
                                로그인
                            </Link>
                        </p>
                    </div>

                    {/* 소셜 버튼은 폼 **밖**에 둔다 — Server Action에 제출하는 자체 form이라 중첩할 수 없다 */}
                    <div className="mb-6 space-y-5">
                        <SocialLoginButtons next={safeNext} inApp={browser.inApp} currentUrl={browser.currentUrl} />
                        <AuthDivider>또는 아이디로 가입</AuthDivider>
                    </div>

                    <SignupForm next={safeNext} />
                </div>
            </div>
        </div>
    )
}
