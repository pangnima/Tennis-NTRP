'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { useRequestKey } from '@/components/common/use-request-key'
import { useActionRun } from '@/components/matches/use-action-run'
import { sendMessageAction } from '@/lib/actions/messages'
import { TYPO } from '@/lib/design/tokens'
import { MESSAGE_MAX, validateMessage } from '@/lib/messages/message'
import { cn } from '@/lib/utils'

/**
 * 쪽지 입력 — 여러 줄 칸 + [보내기]. `draft` = 글·매칭에서 넘어왔을 때의 초안(고쳐서 보낸다).
 * controlled라 서버 오류(차단·받지 않음·답장 전 3통) 뒤에도 적은 글이 남고, 보냈을 때만 비운다.
 * 실패는 **칸 바로 아래 한 줄**(`role="alert"`)로 알리고, 아래 도움말 줄(남은 글자·실시간 안내)은 그대로 둔다(12-14) —
 * 오류가 도움말을 덮어쓰면 무엇이 잘못됐는지만 남고 어떻게 되는지는 안 보인다.
 * 차단은 **보내 봐야** 알린다 — 입력 칸을 미리 막으면 누가 막았는지가 드러난다(0125 정책, 「보낼 수 없습니다」 한 말뿐).
 */
export function MessageForm({ toUserId, draft = '' }: { toUserId: string; draft?: string }) {
    const run = useActionRun()
    const once = useRequestKey()
    const [body, setBody] = useState(draft)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    const left = MESSAGE_MAX - body.trim().length

    function submit() {
        const invalid = validateMessage(body)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const key = once.keyFor(body.trim())
            const failed = await run(() => sendMessageAction(toUserId, body, key))
            once.settle(failed)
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
            {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
            <div className="flex items-center justify-between gap-3">
                <p className={cn(TYPO.caption, 'break-keep', left < 0 && 'text-destructive')}>{left < 100 ? `${left}자 남음` : '실시간이 아닙니다 — 상대에게 알림이 갑니다'}</p>
                <ActionButton type="submit" size="md" variant="solid" disabled={pending || body.trim().length === 0} aria-busy={pending}>
                    {pending ? '보내는 중...' : '보내기'}
                </ActionButton>
            </div>
        </form>
    )
}
