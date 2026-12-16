'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import type { ActionSize } from '@/components/common/action-button-class'
import { ConfirmButton } from '@/components/common/confirm-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { setUserBlockAction } from '@/lib/actions/blocks'
import { blockConfirm, UNBLOCKED_TOAST } from '@/lib/community/block'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { withHonorific } from '@/lib/profile/nickname'
import { cn } from '@/lib/utils'

/**
 * [차단] ↔ [차단 해제] — 차단은 한 번 묻고(무엇이 달라지는지 말한다), 해제는 바로 한다.
 * 차단의 범위는 **게시판과 쪽지**다 — 매칭 참가·매칭룸 댓글은 그대로다. 상대에게 알리지 않는다.
 */
export function BlockButton({ userId, name, blocked, size = 'sm' }: { userId: string; name: string; blocked: boolean; size?: ActionSize }) {
    const run = useActionRun()
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)

    if (blocked) {
        return (
            <span className="inline-flex items-center gap-2">
                {error && <span role="alert" className={cn(TYPO.caption, 'text-destructive')}>{error}</span>}
                <ActionButton
                    size={size} variant="outline" disabled={isPending} aria-busy={isPending} aria-label={`${withHonorific(name)} 차단 해제`}
                    onClick={() => startTransition(async () => {
                        const failed = await run(() => setUserBlockAction(userId, false))
                        setError(failed)
                        if (!failed) notify.success(UNBLOCKED_TOAST)
                    })}
                >
                    {isPending ? '해제 중...' : '차단 해제'}
                </ActionButton>
            </span>
        )
    }
    return (
        <ConfirmButton
            size={size} variant="ghost" tone="destructive" ariaLabel={`${withHonorific(name)} 차단`}
            {...blockConfirm(name)}
            onConfirm={() => run(() => setUserBlockAction(userId, true))}
        >
            차단
        </ConfirmButton>
    )
}
