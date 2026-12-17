'use client'

import { Link } from '@/components/common/app-link'
import { useActionState, useState, type ReactNode } from 'react'

import { AuthDivider } from '@/components/auth/auth-divider'
import { authButtonClass } from '@/components/auth/auth-button-class'
import { ActionButton } from '@/components/common/action-button'
import { FormError } from '@/components/common/form-error'
import { PasswordField } from '@/components/common/password-field'
import { TextField } from '@/components/common/text-field'
import { loginAction } from '@/lib/actions/auth'

type Props = {
    next?: string
    /** 소셜 버튼 — 페이지(서버)가 앱 안 브라우저를 판정해 그려서 넘긴다 */
    social: ReactNode
}

// 누르는 영역을 글자보다 크게(위아래 8px) — 작은 글자 링크를 손가락으로 누른다
const helpLinkCls = 'inline-block py-2 hover:text-foreground'

/**
 * 로그인 폼. 순서 = 아이디·비밀번호 → [로그인] → 아이디 찾기 · 비밀번호 찾기 → 「또는」 소셜 → 맨 아래 [회원가입](한 번만 말한다).
 * 아이디는 controlled다 — React 19가 액션 뒤에 폼을 리셋해, 비밀번호만 틀려도 아이디를 다시 적어야 했다(12-01).
 * 비밀번호는 비워지는 것이 맞다.
 */
export function LoginForm({ next, social }: Props) {
    const [state, formAction, isPending] = useActionState(loginAction, null)
    const [identifier, setIdentifier] = useState('')

    return (
        <div className="space-y-5">
            <form action={formAction} className="space-y-4">
                {next && <input type="hidden" name="next" value={next} />}
                {/* 로그인은 아이디만(0113) — 이메일을 넣으면 서버가 「아이디로 로그인합니다」라고 바로잡는다 */}
                <TextField
                    id="identifier" name="identifier" type="text" label="아이디" placeholder="아이디를 입력하세요"
                    required autoComplete="username" autoCapitalize="none" spellCheck={false}
                    value={identifier} onChange={(e) => setIdentifier(e.target.value)}
                />
                <PasswordField
                    id="password" name="password" label="비밀번호" placeholder="비밀번호를 입력하세요"
                    required autoComplete="current-password"
                />

                <FormError>{state?.error}</FormError>

                <ActionButton variant="solid" size="lg" type="submit" disabled={isPending} className="w-full">
                    {isPending ? '로그인 중...' : '로그인'}
                </ActionButton>

                {/* 버튼 아래 — 칸 사이에 두면 아이디에서 Tab이 비밀번호가 아니라 이 링크로 간다(12-09) */}
                <p className="text-center text-caption text-muted-foreground">
                    <Link href="/find-id" className={helpLinkCls}>아이디 찾기</Link>
                    {' · '}
                    <Link href="/forgot-password" className={helpLinkCls}>비밀번호 찾기</Link>
                </p>
            </form>

            <AuthDivider />
            {social}

            <div className="space-y-2 pt-1">
                <p className="text-center text-caption text-muted-foreground">계정이 없으신가요?</p>
                <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : '/signup'} className={authButtonClass('outline')}>
                    회원가입
                </Link>
            </div>
        </div>
    )
}
