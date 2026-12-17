import { Link } from '@/components/common/app-link'
import { FindIdForm } from '@/components/auth/find-id-form'
import { AuthShell } from '@/components/auth/auth-shell'
import { UNDERLINE_LINK } from '@/lib/design/tokens'

/** 탭 제목 — 루트 템플릿(`%s · ntrp.me`)이 뒤에 붙는다 */
export const metadata = { title: '아이디 찾기' }

const linkCls = `text-foreground transition-colors hover:text-primary ${UNDERLINE_LINK}`

/**
 * 아이디 찾기(0086) — 이름 + 이메일이 맞으면 마스킹된 아이디를 보여준다. 메일을 보내지 않는다.
 * `/forgot-password`와 같은 셸(단일 컬럼). 보호 라우트도 auth-route도 아니라 로그인 여부와 무관하게 열린다.
 */
export default function FindIdPage() {
    return (
        <AuthShell photo="authQuiet">
            <div className="mb-8">
                <h1 className="text-h2 font-bold text-foreground">아이디 찾기</h1>
                <p className="mt-1.5 text-body2 text-muted-foreground">
                    가입할 때 적은 이름과 이메일을 입력해 주세요.
                </p>
            </div>
            <FindIdForm />
            <p className="mt-6 text-center text-body2 text-muted-foreground">
                <Link href="/forgot-password" className={linkCls}>비밀번호 찾기</Link>
                {' · '}
                <Link href="/login" className={linkCls}>로그인</Link>
            </p>
        </AuthShell>
    )
}
