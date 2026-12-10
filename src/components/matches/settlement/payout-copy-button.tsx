'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import type { ActionVariant } from '@/components/common/action-button-class'
import { fieldMessageClass } from '@/components/common/field-class'
import { getPayoutAccountAction } from '@/lib/actions/settlement'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { formatPayoutCopy } from '@/lib/profile/payout-account'
import { cn } from '@/lib/utils'

/**
 * 「참가자」 제목 오른쪽의 [계좌 복사] — 전체 계좌번호를 **누를 때** 서버에서 받아 클립보드에 넣는다(화면·HTML에는 없다).
 * Safari는 서버를 기다린 뒤의 `writeText`를 막는다(누른 손짓이 끝났다고 본다) — 그래서 `ClipboardItem`에
 * 「곧 올 글」을 약속으로 넘긴다. 그것도 안 되는 브라우저에서는 버튼 줄 아래에 글자로 펼쳐 손으로 복사하게 한다
 * (`basis-full` — 버튼들이 놓인 줄바꿈 그릇에서 한 줄을 다 쓴다).
 */
export function PayoutCopyButton({ matchId, amountText, variant = 'solid' }: { matchId: string; amountText: string; variant?: ActionVariant }) {
    const [shown, setShown] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    function copy() {
        startTransition(async () => {
            setError(null)
            const account = getPayoutAccountAction(matchId).then((result) => {
                if (result.error || !result.account) throw new Error(result.error ?? '계좌를 불러오지 못했습니다.')
                return result.account
            })
            const text = account.then((a) => formatPayoutCopy(a, amountText))
            try {
                if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
                    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })])
                } else {
                    await navigator.clipboard.writeText(await text)
                }
                notify.success(`${(await account).bank} 계좌를 복사했습니다`)
            } catch {
                // 서버가 거절했으면 그 이유를, 클립보드만 막혔으면 글자로 펼친다
                await text.then(setShown, (e: unknown) => setError(e instanceof Error ? e.message : '계좌를 불러오지 못했습니다.'))
            }
        })
    }

    return (
        <>
            <ActionButton size="sm" variant={variant} disabled={pending} onClick={copy}>{pending ? '불러오는 중...' : '계좌 복사'}</ActionButton>
            {shown && <p className={cn(TYPO.body2, 'order-last basis-full select-all text-right break-keep wrap-anywhere')}>{shown}</p>}
            {error && <p role="alert" className={cn(fieldMessageClass('destructive'), 'order-last basis-full text-right')}>{error}</p>}
        </>
    )
}
