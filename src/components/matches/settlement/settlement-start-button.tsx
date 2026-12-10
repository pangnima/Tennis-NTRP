'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import type { ActionVariant } from '@/components/common/action-button-class'
import { AppDialog } from '@/components/common/app-dialog'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { startSettlementAction } from '@/lib/actions/settlement'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { formatAmountInput, parseAmount } from '@/lib/matches/fee'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/navigation'

type Props = {
    matchId: string
    /** 버튼 이름 — 「정산 시작」·「금액 변경」·「다시 열기」 */
    label: string
    variant?: ActionVariant
    /** 미리 채울 1인당 금액(코트비 ÷ 지금 인원, 또는 지금 금액) */
    initialAmount: number | null
    /** 받는 계좌의 가린 한 줄 — 무엇이 참가자에게 열리는지 누르기 전에 본다 */
    accountLine: string
    /** 처음 시작인가 — 설명과 성공 문구가 다르다 */
    restart?: boolean
}

/**
 * 호스트의 [정산 시작] — 칸 하나짜리 팝업(1인당 금액). 누르면 그 금액이 모두에게 고정되어 보이고,
 * 내 정산 계좌가 이 매칭의 참가 회원에게 열린다. 금액 변경과 마감한 정산 다시 열기도 같은 팝업이다.
 */
export function SettlementStartButton({ matchId, label, variant = 'outline', initialAmount, accountLine, restart = false }: Props) {
    const router = useRouter()
    const initialText = initialAmount ? formatAmountInput(String(initialAmount)) : ''
    const [open, setOpen] = useState(false)
    const [value, setValue] = useState(initialText)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    function save() {
        startTransition(async () => {
            const result = await startSettlementAction(matchId, parseAmount(value))
            if (result.error) return setError(result.error)
            setOpen(false)
            notify.success(restart ? '정산 금액을 저장했습니다' : '정산을 시작했습니다')
            router.refresh()
        })
    }

    return (
        <>
            <ActionButton size="sm" variant={variant} onClick={() => { setError(null); setValue(initialText); setOpen(true) }}>{label}</ActionButton>
            <AppDialog
                open={open} onOpenChange={setOpen} title={label}
                description="1인당 금액을 정하면 참가자 모두에게 같은 금액이 보이고, 참가 회원이 내 정산 계좌를 복사할 수 있습니다."
                footer={<FormActions submitLabel={label} pendingLabel="저장하는 중..." onSubmit={save} onCancel={() => setOpen(false)} isPending={isPending} disabled={!value} />}
            >
                <label htmlFor="settlement-amount" className={TYPO.label}>1인당 금액(원)</label>
                <input
                    id="settlement-amount" inputMode="numeric" placeholder="예: 10,000" maxLength={12}
                    value={value} onChange={(e) => { setValue(formatAmountInput(e.target.value)); setError(null) }} className={fieldClass()}
                />
                <p className={cn(TYPO.caption, 'break-keep')}>받는 계좌 · {accountLine}</p>
                {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
            </AppDialog>
        </>
    )
}
