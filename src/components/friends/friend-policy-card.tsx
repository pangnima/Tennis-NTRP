'use client'

import { useState, useTransition } from 'react'

import { Switch } from '@/components/ui/switch'
import { setFriendPolicyAction } from '@/lib/actions/friends'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { cn } from '@/lib/utils'

/**
 * 내 정보의 「친구 요청 받기」(0147) — 「쪽지 받기」와 같은 모양: 스위치 하나, 바꾸면 바로 저장한다.
 * 끄면 **새 요청만** 받지 않는다 — 내가 보내는 요청 · 이미 와 있는 요청 · 친구 사이는 그대로다.
 */
export function FriendPolicyCard({ initialOpen }: { initialOpen: boolean }) {
    const [open, setOpen] = useState(initialOpen)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    function change(next: boolean) {
        setOpen(next)
        setError(null)
        startTransition(async () => {
            const result = await reachable(() => setFriendPolicyAction(next))
            if (result.error) { setOpen(!next); return setError(result.error) }
            notify.success(next ? '친구 요청을 받습니다' : '친구 요청을 받지 않습니다')
        })
    }

    return (
        <div className={cn(CARD_BASE, 'space-y-2 p-5 sm:p-6')}>
            <div className="flex items-center justify-between gap-3">
                <label htmlFor="friend-open" className={cn(TYPO.h4, 'cursor-pointer')}>친구 요청 받기</label>
                <Switch id="friend-open" checked={open} disabled={pending} onCheckedChange={(checked) => change(checked === true)} />
            </div>
            <p className={cn(TYPO.caption, 'break-keep')}>끄면 다른 회원이 나에게 친구 요청을 보낼 수 없습니다. 내가 보내는 요청과 지금의 친구는 그대로입니다.</p>
            {error && <p role="alert" className={cn(TYPO.body2, 'text-destructive')}>{error}</p>}
        </div>
    )
}
