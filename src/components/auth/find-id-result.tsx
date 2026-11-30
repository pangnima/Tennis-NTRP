import Link from 'next/link'
import { FindIdMailButton } from '@/components/auth/find-id-mail-button'
import { SocialLoginButtons } from '@/components/auth/social-login-buttons'
import { authButtonClass } from '@/components/auth/auth-button-class'
import { providerLabel } from '@/lib/auth/account-providers'
import { AUTH_MAIL_ENABLED } from '@/lib/auth/auth-mail-mode'
import type { FindIdResult } from '@/lib/auth/find-id'

const cardCls = 'rounded-md border border-border bg-muted/40 px-4 py-5 text-body text-foreground space-y-4'
const primaryCls = authButtonClass('accent')
const outlineCls = authButtonClass('outline')

type Props = {
    result: Exclude<FindIdResult, { kind: 'none' }>
    /** 방금 찾은 이름·이메일 — [메일로 받기]가 같은 값으로 서버에 다시 확인한다 */
    query?: { name: string; email: string }
}

/**
 * 아이디 찾기 결과 카드(0086 → 0113). 둘 중 하나 — `none`은 폼이 자기 자리에서 말하므로 여기 오지 않는다.
 * 가린 값을 그대로 보인다(원문은 서버에도 오지 않는다). 전체 아이디는 메일로(`AUTH_MAIL_ENABLED`) —
 * 메일이 꺼진 동안은 운영자 문의. 다음 손을 함께 준다 — 로그인·비밀번호 찾기.
 */
export function FindIdResultCard({ result, query }: Props) {
    if (result.kind === 'login_id') {
        const canMail = AUTH_MAIL_ENABLED && !!query
        return (
            <div className={cardCls}>
                <p className="break-keep">
                    회원님의 아이디는{' '}
                    <span className="font-semibold tracking-wider text-foreground">{result.masked}</span> 입니다.
                </p>
                <p className="text-body2 text-muted-foreground break-keep">
                    {canMail
                        ? '뒷부분은 가려져 있습니다. 전체 아이디는 가입한 이메일로 받을 수 있습니다.'
                        : '뒷부분은 가려져 있습니다. 아이디가 떠오르지 않으면 운영자에게 문의해 주세요.'}
                </p>
                {canMail && query && <FindIdMailButton query={query} />}
                <div className="grid gap-2">
                    <Link href="/login" className={primaryCls}>로그인</Link>
                    <Link href="/forgot-password" className={outlineCls}>비밀번호 찾기</Link>
                </div>
            </div>
        )
    }

    const label = providerLabel(result.provider) ?? '소셜'
    return (
        <div className={cardCls}>
            <p className="break-keep">
                이 계정은 <span className="font-semibold text-foreground">{label}</span> 계정으로 가입했습니다.
                아이디와 비밀번호 없이 아래 버튼으로 로그인합니다.
            </p>
            <SocialLoginButtons />
        </div>
    )
}
