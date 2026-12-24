'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { useRequestKey } from '@/components/common/use-request-key'
import { useActionRun } from '@/components/matches/use-action-run'
import { addPostCommentAction } from '@/lib/actions/community'
import { TYPO } from '@/lib/design/tokens'
import { COMMENT_MAX, validateComment } from '@/lib/matches/comments'
import { cn } from '@/lib/utils'

/** 댓글 입력 — 여러 줄 칸 + [등록]. controlled라 서버 오류 뒤에도 적은 글이 남고, 성공했을 때만 비운다 */
export function PostCommentForm({ postId }: { postId: string }) {
    const run = useActionRun()
    const once = useRequestKey()
    const [body, setBody] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    const left = COMMENT_MAX - body.trim().length

    function submit() {
        const invalid = validateComment(body)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const key = once.keyFor(body.trim())
            const failed = await run(() => addPostCommentAction(postId, body, key))
            once.settle(failed)
            setError(failed)
            if (!failed) setBody('')
        })
    }

    return (
        <form className="space-y-2 p-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
            <label htmlFor="post-comment" className="sr-only">댓글</label>
            <textarea
                id="post-comment" value={body} rows={2} maxLength={COMMENT_MAX + 50}
                onChange={(e) => { setBody(e.target.value); setError(null) }}
                placeholder="댓글을 적어 주세요" className={fieldClass({ multiline: true })}
            />
            <div className="flex items-center justify-between gap-3">
                {error
                    ? <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>
                    : <p className={cn(TYPO.caption, left < 0 && 'text-destructive')}>{left < 50 ? `${left}자 남음` : '글쓴이에게 알림이 갑니다'}</p>}
                <ActionButton type="submit" size="sm" variant="outline" disabled={pending || body.trim().length === 0}>
                    {pending ? '등록하는 중...' : '등록'}
                </ActionButton>
            </div>
        </form>
    )
}
