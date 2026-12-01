'use client'

import { useActionState, useState } from 'react'
import { ActionButton } from '@/components/common/action-button'
import { FindIdResultCard } from '@/components/auth/find-id-result'
import { FormError } from '@/components/common/form-error'
import { findLoginIdAction, type FindIdActionState } from '@/lib/actions/recovery'
import { TextField } from '@/components/common/text-field'

/**
 * 아이디 찾기 폼(0086) — 이름 + 이메일. 맞으면 폼 대신 결과 카드를 보인다.
 *
 * 이름 칸은 `NameField`를 쓰지 않는다 — 그 필드의 숫자 금지(0081)는 **가입** 규칙이고, 이름에
 * 숫자가 있는 기존 계정도 찾을 수 있어야 한다. 불일치는 "어느 쪽이 틀렸는지" 말하지 않는다.
 *
 * 두 칸은 controlled다 — React 19가 액션 뒤에 폼을 리셋해, 한 글자 틀려도 둘 다 다시 적어야 했다(12-01).
 * 결과 카드의 [다시 찾기]는 지금 결과를 덮어 폼으로 돌아온다(적은 값은 남는다).
 */
export function FindIdForm() {
    const [state, formAction, isPending] = useActionState(findLoginIdAction, null)
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    // [다시 찾기]로 덮은 결과 — 새 결과가 오면 참조가 달라져 저절로 다시 보인다
    const [dismissed, setDismissed] = useState<FindIdActionState | null>(null)

    if (state?.result && state.result.kind !== 'none' && state !== dismissed) {
        return <FindIdResultCard result={state.result} query={state.query} onRetry={() => setDismissed(state)} />
    }

    const notFound = state?.result?.kind === 'none'

    return (
        <form action={formAction} className="space-y-4">
            <TextField
                id="name" name="name" type="text" label="이름" placeholder="가입할 때 적은 이름" required autoComplete="name" maxLength={20}
                value={name} onChange={(e) => setName(e.target.value)}
            />
            <TextField
                id="email" name="email" type="email" label="이메일" placeholder="name@email.com" required autoComplete="email"
                value={email} onChange={(e) => setEmail(e.target.value)}
            />

            <FormError>{state?.error ?? (notFound ? '입력한 이름과 이메일이 일치하는 회원이 없습니다.' : null)}</FormError>

            <ActionButton variant="solid" size="lg" type="submit" disabled={isPending} className="w-full">
                {isPending ? '확인 중...' : '아이디 찾기'}
            </ActionButton>
        </form>
    )
}
