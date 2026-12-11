'use client'

import { useActionState, useState } from 'react'
import { ActionButton } from '@/components/common/action-button'
import { FormError } from '@/components/common/form-error'
import { requestPasswordResetAction } from '@/lib/actions/recovery'
import { ADMIN_CONTACT_EMAIL } from '@/lib/auth/auth-mail-mode'
import { TEXT_LINK } from '@/lib/design/tokens'
import { TextField } from '@/components/common/text-field'

export function ForgotPasswordForm() {
    const [state, formAction, isPending] = useActionState(requestPasswordResetAction, null)
    // controlled — 오류 뒤에도 적은 아이디가 남는다(React 19가 액션 뒤에 폼을 리셋한다)
    const [identifier, setIdentifier] = useState('')

    // 전송 성공 시 폼 대신 안내 문구만 노출 (계정 존재 여부는 노출하지 않음)
    if (state?.success) {
        return (
            <div className="rounded-md border border-border bg-muted/40 px-4 py-5 space-y-3 break-keep">
                <p className="text-body text-foreground">
                    입력한 정보가 가입되어 있다면 가입한 이메일로 비밀번호 재설정 링크를 보냈습니다.
                    메일함을 확인해 주세요.
                </p>
                {/* 메일을 켠 뒤(12-11)의 마지막 길 — 운영자 문의 카드는 이 한 줄로 줄었다 */}
                <p className="text-body2 text-muted-foreground">
                    몇 분이 지나도 오지 않으면 스팸함을 확인하고, 그래도 없으면{' '}
                    {ADMIN_CONTACT_EMAIL
                        ? <a href={`mailto:${ADMIN_CONTACT_EMAIL}?subject=${encodeURIComponent('[ntrp.me] 비밀번호 재설정 메일이 오지 않아요')}`} className={TEXT_LINK}>운영자에게 문의</a>
                        : '운영자에게 문의'}
                    해 주세요.
                </p>
            </div>
        )
    }

    return (
        <form action={formAction} className="space-y-4">
            {/* 아이디만 받는다(0113) — 서버가 가입 이메일을 찾아 그쪽으로 보낸다 */}
            <TextField
                id="identifier" name="identifier" type="text" label="아이디" placeholder="아이디를 입력하세요"
                required autoComplete="username" autoCapitalize="none" spellCheck={false}
                value={identifier} onChange={(e) => setIdentifier(e.target.value)}
            />

            <FormError>{state?.error}</FormError>

            <ActionButton variant="solid" size="lg" type="submit" disabled={isPending} className="w-full">
                {isPending ? '전송 중...' : '재설정 링크 보내기'}
            </ActionButton>
        </form>
    )
}
