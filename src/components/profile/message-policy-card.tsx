'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'

import { Switch } from '@/components/ui/switch'
import { setMessagePolicyAction } from '@/lib/actions/messages'
import { notify } from '@/lib/feedback/notify'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 내 정보의 「쪽지 받기」 — 스위치 하나, 바꾸면 바로 저장한다(화면이 그대로인 성공이라 토스트로 알린다).
 * 끄면 받지도 보내지도 않는다 — 이미 주고받은 쪽지는 쪽지함에 남는다.
 */
export function MessagePolicyCard({ initialOpen }: { initialOpen: boolean }) {
    const [open, setOpen] = useState(initialOpen)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    function change(next: boolean) {
        setOpen(next)
        setError(null)
        startTransition(async () => {
            const result = await reachable(() => setMessagePolicyAction(next))
            if (result.error) { setOpen(!next); return setError(result.error) }
            notify.success(next ? '쪽지를 받습니다' : '쪽지를 받지 않습니다')
        })
    }

    return (
        <div className={cn(CARD_BASE, 'space-y-2 p-5 sm:p-6')}>
            <div className="flex items-center justify-between gap-3">
                <label htmlFor="message-open" className={cn(TYPO.h4, 'cursor-pointer')}>쪽지 받기</label>
                <Switch id="message-open" checked={open} disabled={pending} onCheckedChange={(checked) => change(checked === true)} />
            </div>
            <p className={cn(TYPO.caption, 'break-keep')}>끄면 다른 회원이 나에게 쪽지를 보낼 수 없고, 나도 보낼 수 없습니다. 이미 주고받은 쪽지는 남습니다.</p>
            {error && <p role="alert" className={cn(TYPO.body2, 'text-destructive')}>{error}</p>}
        </div>
    )
}
