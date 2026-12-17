import { Link } from '@/components/common/app-link'

import { AuthShell } from '@/components/auth/auth-shell'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'
import { FormError } from '@/components/common/form-error'
import { mapResetQueryError } from '@/lib/auth/auth-error-messages'
import { UNDERLINE_LINK } from '@/lib/design/tokens'

/** 탭 제목 — 루트 템플릿(`%s · ntrp.me`)이 뒤에 붙는다 */
export const metadata = { title: '비밀번호 찾기' }

const linkCls = `text-foreground transition-colors hover:text-primary ${UNDERLINE_LINK}`

/**
 * 비밀번호 찾기 — 「아이디」를 받아 가입한 이메일로 재설정 링크를 보낸다. 만료된 링크로 돌아오면 위에 배너를 그린다.
 */
export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const { error } = await searchParams
    const notice = mapResetQueryError(error)

    return (
        <AuthShell photo="authQuiet">
            <div className="mb-8">
                <h1 className="text-h2 font-bold text-foreground">비밀번호 찾기</h1>
                <p className="mt-1.5 text-body2 text-muted-foreground">
                    아이디를 입력하면 가입한 이메일로 재설정 링크를 보내드립니다.
                </p>
            </div>
            <FormError className="mb-4">{notice}</FormError>
            <ForgotPasswordForm />
            <p className="mt-6 text-center text-body2 text-muted-foreground">
                <Link href="/find-id" className={linkCls}>아이디 찾기</Link>
                {' · '}
                <Link href="/login" className={linkCls}>로그인</Link>
            </p>
        </AuthShell>
    )
}
