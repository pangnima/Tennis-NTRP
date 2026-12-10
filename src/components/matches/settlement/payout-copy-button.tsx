'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { fieldMessageClass } from '@/components/common/field-class'
import { getPayoutAccountAction } from '@/lib/actions/settlement'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { formatPayoutCopy } from '@/lib/profile/payout-account'
import { cn } from '@/lib/utils'

/**
 * [계좌 복사] — 전체 계좌번호를 **누를 때** 서버에서 받아 클립보드에 넣는다(평소 화면에는 가린 모양만 있다).
 * Safari는 서버를 기다린 뒤의 `writeText`를 막는다(누른 손짓이 끝났다고 본다) — 그래서 `ClipboardItem`에
 * 「곧 올 글」을 약속으로 넘긴다. 그것도 안 되는 브라우저에서는 그 자리에 글자로 펼쳐 손으로 복사하게 한다.
 */
export function PayoutCopyButton({ matchId, amountText }: { matchId: string; amountText: string }) {
    const [shown, setShown] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    function copy() {
        startTransition(async () => {
            setError(null)
            const text = getPayoutAccountAction(matchId).then((result) => {
                if (result.error || !result.account) throw new Error(result.error ?? '계좌를 불러오지 못했습니다.')
                return formatPayoutCopy(result.account, amountText)
            })
            try {
                if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
                    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })])
                } else {
                    await navigator.clipboard.writeText(await text)
                }
                await text
                notify.success('계좌를 복사했습니다')
            } catch {
                // 서버가 거절했으면 그 이유를, 클립보드만 막혔으면 글자로 펼친다
                await text.then(setShown, (e: unknown) => setError(e instanceof Error ? e.message : '계좌를 불러오지 못했습니다.'))
            }
        })
    }

    return (
        <span className="flex min-w-0 flex-col items-end gap-1">
            <ActionButton size="sm" variant="solid" disabled={pending} onClick={copy}>{pending ? '불러오는 중...' : '계좌 복사'}</ActionButton>
            {shown && <span className={cn(TYPO.body2, 'select-all break-keep wrap-anywhere')}>{shown}</span>}
            {error && <span role="alert" className={fieldMessageClass('destructive')}>{error}</span>}
        </span>
    )
}
