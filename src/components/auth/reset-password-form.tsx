'use client'

import { useActionState, useState } from 'react'

import { PasswordRulesHint } from '@/components/auth/password-rules-hint'
import { ActionButton } from '@/components/common/action-button'
import { FormError } from '@/components/common/form-error'
import { PasswordField } from '@/components/common/password-field'
import { resetPasswordAction } from '@/lib/actions/recovery'
import { PASSWORD_MIN_LEN, PASSWORD_MISMATCH_MESSAGE } from '@/lib/auth/password-policy'

export function ResetPasswordForm() {
    const [state, formAction, isPending] = useActionState(resetPasswordAction, null)
    // 두 칸 모두 controlled — 체크리스트·일치 검사가 값을 읽고, 서버 오류 뒤에도 값이 남는다
    const [password, setPassword] = useState('')
    const [confirm, setConfirm] = useState('')
    const mismatch = confirm.length > 0 && password !== confirm

    return (
        <form action={formAction} className="space-y-4">
            <div>
                <PasswordField
                    id="new_password" name="new_password" label="새 비밀번호" placeholder="영문·숫자·특수문자"
                    required minLength={PASSWORD_MIN_LEN} autoComplete="new-password"
                    value={password} onChange={(e) => setPassword(e.target.value)}
                />
                <PasswordRulesHint value={password} className="mt-1.5" />
            </div>

            <PasswordField
                id="confirm_password" name="confirm_password" label="새 비밀번호 확인" placeholder="비밀번호를 다시 입력하세요"
                required minLength={PASSWORD_MIN_LEN} autoComplete="new-password"
                value={confirm} onChange={(e) => setConfirm(e.target.value)}
                aria-invalid={mismatch} message={mismatch ? PASSWORD_MISMATCH_MESSAGE : undefined} messageTone="destructive"
            />

            <FormError>{state?.error}</FormError>

            <ActionButton variant="solid" size="lg" type="submit" disabled={isPending || mismatch} className="w-full">
                {isPending ? '변경 중...' : '비밀번호 변경'}
            </ActionButton>
        </form>
    )
}
