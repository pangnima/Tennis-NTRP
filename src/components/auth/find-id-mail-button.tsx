'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { sendLoginIdMailAction, type MailActionState } from '@/lib/actions/recovery'
import { UNREACHABLE_MESSAGE } from '@/lib/feedback/reachable'

type Props = { query: { name: string; email: string } }

/**
 * 아이디 찾기 결과의 [메일로 전체 아이디 받기] — 화면에는 가린 아이디만 보이므로, 전체는 메일함을 가진 사람만
 * 본다. 메일의 링크를 열면 전체 아이디를 보여 주고 비밀번호도 새로 정할 수 있다(링크는 재설정 링크 하나).
 * 서버가 이름 + 이메일을 다시 확인한다 — 넘긴 값은 믿지 않는다.
 */
export function FindIdMailButton({ query }: Props) {
    const [state, setState] = useState<MailActionState | null>(null)
    const [isPending, startTransition] = useTransition()

    if (state?.success) {
        return (
            <p className="text-body2 text-foreground break-keep">
                가입한 이메일로 링크를 보냈습니다. 링크를 열면 전체 아이디를 보여 드리고, 비밀번호도 새로 정할 수 있습니다.
            </p>
        )
    }

    const send = () => startTransition(async () => setState(await sendLoginIdMailAction(query.name, query.email).catch((): MailActionState => ({ error: UNREACHABLE_MESSAGE }))))

    return (
        <div className="space-y-2">
            <ActionButton variant="outline" size="lg" onClick={send} disabled={isPending} className="w-full">
                {isPending ? '보내는 중...' : '메일로 전체 아이디 받기'}
            </ActionButton>
            {state?.error && <p role="alert" className="text-body2 text-destructive">{state.error}</p>}
        </div>
    )
}
