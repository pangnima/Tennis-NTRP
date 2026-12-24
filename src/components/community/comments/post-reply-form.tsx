'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { useRequestKey } from '@/components/common/use-request-key'
import { useActionRun } from '@/components/matches/use-action-run'
import { addPostReplyAction } from '@/lib/actions/community'
import { TYPO } from '@/lib/design/tokens'
import { COMMENT_MAX, validateComment } from '@/lib/matches/comments'
import { cn } from '@/lib/utils'

/**
 * 답글 달기 — 묶음 맨 아래의 [답글 달기]를 누르면 그 자리에 칸이 펴진다(팝업 없음). 답글은 원댓글에만 단다(한 단계, 0141).
 * controlled라 서버 오류 뒤에도 적은 글이 남고, 성공하면 비우고 접는다.
 */
export function PostReplyForm({ parentId, authorName }: { parentId: string; authorName: string }) {
    const run = useActionRun()
    const once = useRequestKey()
    const [open, setOpen] = useState(false)
    const [body, setBody] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    const left = COMMENT_MAX - body.trim().length
    const fieldId = `post-reply-${parentId}`

    function submit() {
        const invalid = validateComment(body)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const key = once.keyFor(body.trim())
            const failed = await run(() => addPostReplyAction(parentId, body, key))
            once.settle(failed)
            setError(failed)
            if (!failed) { setBody(''); setOpen(false) }
        })
    }

    if (!open) {
        return (
            <div className="px-4 pb-2">
                <ActionButton size="xs" variant="ghost" onClick={() => setOpen(true)} aria-label={`${authorName}의 댓글에 답글 달기`}>답글 달기</ActionButton>
            </div>
        )
    }
    return (
        <form className="space-y-2 px-4 pb-3" onSubmit={(e) => { e.preventDefault(); submit() }}>
            <label htmlFor={fieldId} className="sr-only">답글</label>
            <textarea
                id={fieldId} value={body} rows={2} maxLength={COMMENT_MAX + 50} autoFocus
                onChange={(e) => { setBody(e.target.value); setError(null) }}
                placeholder="답글을 적어 주세요" className={fieldClass({ multiline: true })}
            />
            <div className="flex items-center justify-between gap-3">
                {error
                    ? <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>
                    : <p className={cn(TYPO.caption, left < 0 && 'text-destructive')}>{left < 50 ? `${left}자 남음` : '댓글 쓴 사람에게 알림이 갑니다'}</p>}
                <div className="flex shrink-0 items-center gap-2">
                    <ActionButton type="submit" size="sm" variant="outline" disabled={pending || body.trim().length === 0}>
                        {pending ? '등록하는 중...' : '등록'}
                    </ActionButton>
                    <ActionButton size="sm" variant="ghost" disabled={pending} onClick={() => { setOpen(false); setError(null) }}>취소</ActionButton>
                </div>
            </div>
        </form>
    )
}
