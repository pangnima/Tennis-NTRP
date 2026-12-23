'use client'

import { reachable } from '@/lib/feedback/reachable'
import { fieldMessageClass } from '@/components/common/field-class'
import { useState, useTransition } from 'react'
import { ActionButton } from '@/components/common/action-button'
import { markNotificationsReadAction } from '@/lib/actions/notifications'

/** 전체 목록 헤더의 [모두 읽음] — 안 읽은 것이 없으면 비활성 */
export function MarkAllReadButton({ unreadCount }: { unreadCount: number }) {
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)

    return (
        <div className="flex flex-col items-end gap-1">
        <ActionButton
            size="md"
            disabled={unreadCount === 0 || isPending}
            onClick={() =>
                startTransition(async () => {
                    const result = await reachable(() => markNotificationsReadAction(undefined, { redraw: true }))
                    setError(result.error)
                })
            }
        >
            {isPending ? '처리 중...' : '모두 읽음'}
        </ActionButton>
        {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
        </div>
    )
}
