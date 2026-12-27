import { Link } from '@/components/common/app-link'
import { AuthDivider } from '@/components/auth/auth-divider'
import { BracketImportNotice } from '@/components/auth/bracket-import-notice'
import { SignupForm } from '@/components/auth/signup-form'
import { SocialLoginButtons } from '@/components/auth/social-login-buttons'
import { readRequestBrowser } from '@/lib/auth/request-browser'
import { isSafeNext } from '@/lib/auth/safe-next'
import { AuthShell } from '@/components/auth/auth-shell'
import { TYPO, UNDERLINE_LINK } from '@/lib/design/tokens'

/** 탭 제목 — 루트 템플릿(`%s · ntrp.me`)이 뒤에 붙는다 */
export const metadata = { title: '가입' }

/**
 * `?next=` — 가입한 뒤 돌아갈 내부 경로(0108). 초대 링크로 온 사람이 가입해도 초대가 끊기지 않게 폼·소셜 버튼·로그인 링크가
 * 같은 값을 들고 간다(로그인 화면과 같은 규칙 — 내부 경로만).
 *
 * 소셜 버튼이 **폼 위**다(12-01) — 소셜로 가입할 사람이 긴 폼을 다 지나야 버튼을 찾았다.
 *
 * **가입은 두 단계다**(12-27, 오너 결정) — 여기는 1단계 「계정」(아이디 · 이메일 · 비밀번호 · 동의, 또는 소셜 로그인),
 * 2단계 「프로필」은 `/onboarding/profile`이 받는다. `next`는 2단계가 이어받는다.
 */
export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
    const { next } = await searchParams
    const safeNext = isSafeNext(next) ? next : undefined
    const query = safeNext ? `?next=${encodeURIComponent(safeNext)}` : ''
    const browser = await readRequestBrowser(`/signup${query}`)
    return (
        <AuthShell photo="authSignup" width="md" caption={<>첫 게임부터<br />쌓입니다</>}>
            <div className="mb-8">
                <p className={TYPO.eyebrow}>1 / 2 계정</p>
                <h1 className="mt-2 text-h2 font-bold text-foreground">계정 만들기</h1>
                <p className="mt-1.5 text-body2 text-muted-foreground">
                    이미 계정이 있으신가요?{' '}
                    <Link href={`/login${query}`} className={`text-foreground transition-colors hover:text-primary ${UNDERLINE_LINK}`}>
                        로그인
                    </Link>
                </p>
            </div>

            {/* 소셜 버튼은 폼 **밖**에 둔다 — Server Action에 제출하는 자체 form이라 중첩할 수 없다 */}
            <div className="mb-6 space-y-5">
                <BracketImportNotice next={safeNext} />
                <SocialLoginButtons next={safeNext} inApp={browser.inApp} currentUrl={browser.currentUrl} />
                <AuthDivider>또는 아이디로 가입</AuthDivider>
            </div>

            <SignupForm next={safeNext} />
        </AuthShell>
    )
}
