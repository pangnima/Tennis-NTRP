'use client'

import { notify } from '@/lib/feedback/notify'
import { useActionState, useState } from 'react'
import { PasswordRulesHint } from '@/components/auth/password-rules-hint'
import { ActionButton } from '@/components/common/action-button'
import { FormError } from '@/components/common/form-error'
import { PasswordField } from '@/components/common/password-field'
import { updatePasswordAction } from '@/lib/actions/profile'
import { reachableState } from '@/lib/feedback/reachable'
import { PASSWORD_MIN_LEN, PASSWORD_MISMATCH_MESSAGE } from '@/lib/auth/password-policy'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

const EMPTY = { current: '', next: '', confirm: '' }
type PasswordState = Awaited<ReturnType<typeof updatePasswordAction>>

/**
 * 내 정보의 비밀번호 변경. 세 칸이 controlled다 — React 19가 액션 뒤에 폼을 리셋해, 현재 비밀번호 하나만 틀려도
 * 셋을 다 다시 적어야 했다(12-01). **성공했을 때만** 비운다. 바꾸면 다른 기기는 로그아웃된다(`updatePasswordAction`).
 */
export function PasswordChangeForm() {
    const [values, setValues] = useState(EMPTY)
    // 액션을 한 겹 싸서 성공한 그 자리에서 칸을 비우고 알린다(effect로 상태를 뒤따라 고치지 않는다)
    const [state, formAction, isPending] = useActionState(async (prev: PasswordState, formData: FormData) => {
        const result = await reachableState(() => updatePasswordAction(prev, formData))
        if (result?.success) {
            setValues(EMPTY)
            notify.success('비밀번호를 바꿨습니다. 다른 기기에서는 로그아웃됩니다')
        }
        return result
    }, null)
    const mismatch = values.confirm.length > 0 && values.next !== values.confirm

    const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((prev) => ({ ...prev, [key]: e.target.value }))

    return (
        <form action={formAction} className={cn(CARD_BASE, 'p-5 sm:p-6 space-y-4')}>
            <div>
                <h2 className={TYPO.h4}>비밀번호 변경</h2>
                <p className={cn(TYPO.caption, 'mt-1 break-keep')}>현재 비밀번호를 확인한 뒤 새 비밀번호로 바꿉니다.</p>
            </div>

            <PasswordField
                id="current_password" name="current_password" label="현재 비밀번호" placeholder="현재 비밀번호 입력"
                required autoComplete="current-password" value={values.current} onChange={set('current')}
            />

            <div>
                <PasswordField
                    id="new_password" name="new_password" label="새 비밀번호" placeholder="영문·숫자·특수문자"
                    required minLength={PASSWORD_MIN_LEN} autoComplete="new-password" value={values.next} onChange={set('next')}
                />
                <PasswordRulesHint value={values.next} className="mt-1.5" />
            </div>

            <PasswordField
                id="confirm_password" name="confirm_password" label="새 비밀번호 확인" placeholder="새 비밀번호 재입력"
                required autoComplete="new-password" value={values.confirm} onChange={set('confirm')}
                aria-invalid={mismatch} message={mismatch ? PASSWORD_MISMATCH_MESSAGE : undefined} messageTone="destructive"
            />

            <FormError>{state?.error}</FormError>

            <ActionButton variant="solid" size="lg" type="submit" disabled={isPending || mismatch} className="w-full">
                {isPending ? '변경 중...' : '비밀번호 변경'}
            </ActionButton>
        </form>
    )
}
