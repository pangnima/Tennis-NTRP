import { AuthShell } from '@/components/auth/auth-shell'
import { BracketImportNotice } from '@/components/auth/bracket-import-notice'
import { LoginForm } from '@/components/auth/login-form'
import { SocialLoginButtons } from '@/components/auth/social-login-buttons'
import { Link } from '@/components/common/app-link'
import { FormError } from '@/components/common/form-error'
import { Notice } from '@/components/common/notice'
import { mapAuthQueryError, mapAuthQueryNotice } from '@/lib/auth/auth-error-messages'
import { readRequestBrowser } from '@/lib/auth/request-browser'
import { isSafeNext } from '@/lib/auth/safe-next'
import { TYPO, UNDERLINE_LINK } from '@/lib/design/tokens'
import { NAV_LABEL } from '@/lib/nav-items'

/** 탭 제목 — 루트 템플릿(`%s · ntrp.me`)이 뒤에 붙는다 */
export const metadata = { title: '로그인' }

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
        <AuthShell photo="authLogin" caption={<>코트 위의 기록이<br />실력이 됩니다</>}>
            <h1 className={TYPO.h2}>다시 만나서 반가워요</h1>
            <div className="mt-8 space-y-5">
                {noticeMessage && <Notice variant="inline" tone="win">{noticeMessage}</Notice>}
                <BracketImportNotice next={safeNext} />
                <FormError>{errorMessage}</FormError>
                <LoginForm
                    next={safeNext}
                    social={<SocialLoginButtons next={safeNext} inApp={browser.inApp} currentUrl={browser.currentUrl} />}
                />
                {/* 로그인하지 않고 쓰는 공개 도구의 입구(12-24) — 폼(`LoginForm`)은 랜딩 타일과 함께 써서 여기 페이지에 둔다 */}
                <p className={`${TYPO.body2Muted} text-center break-keep`}>
                    <Link href="/bracket" className={`text-foreground transition-colors hover:text-primary ${UNDERLINE_LINK}`}>
                        로그인 없이 {NAV_LABEL.bracket}
                    </Link>
                </p>
            </div>
        </AuthShell>
    )
}
