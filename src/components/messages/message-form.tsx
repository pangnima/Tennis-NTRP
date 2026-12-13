'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { useActionRun } from '@/components/matches/use-action-run'
import { sendMessageAction } from '@/lib/actions/messages'
import { TYPO } from '@/lib/design/tokens'
import { MESSAGE_MAX, validateMessage } from '@/lib/messages/message'
import { cn } from '@/lib/utils'

/**
 * 쪽지 입력 — 여러 줄 칸 + [보내기]. `draft` = 글·매칭에서 넘어왔을 때의 초안(고쳐서 보낸다).
 * controlled라 서버 오류(차단·받지 않음·답장 전 3통) 뒤에도 적은 글이 남고, 보냈을 때만 비운다.
 */
export function MessageForm({ toUserId, draft = '' }: { toUserId: string; draft?: string }) {
    const run = useActionRun()
    const [body, setBody] = useState(draft)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    const left = MESSAGE_MAX - body.trim().length

    function submit() {
        const invalid = validateMessage(body)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const failed = await run(() => sendMessageAction(toUserId, body))
            setError(failed)
            if (!failed) setBody('')
        })
    }

    return (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); submit() }}>
            <label htmlFor="message-body" className="sr-only">쪽지</label>
            <textarea
                id="message-body" value={body} rows={3} maxLength={MESSAGE_MAX + 50}
                onChange={(e) => { setBody(e.target.value); setError(null) }}
                placeholder="쪽지를 적어 주세요" className={fieldClass({ multiline: true })}
            />
            <div className="flex items-center justify-between gap-3">
                {error
                    ? <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>
                    : <p className={cn(TYPO.caption, 'break-keep', left < 0 && 'text-destructive')}>{left < 100 ? `${left}자 남음` : '실시간이 아닙니다 — 상대에게 알림이 갑니다'}</p>}
                <ActionButton type="submit" size="md" variant="solid" disabled={pending || body.trim().length === 0}>
                    {pending ? '보내는 중...' : '보내기'}
                </ActionButton>
            </div>
        </form>
    )
}
