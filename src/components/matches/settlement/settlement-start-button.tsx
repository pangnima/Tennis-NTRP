'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { startSettlementAction } from '@/lib/actions/settlement'
import { FORM_ACTION_ROW, FORM_CANCEL, FORM_SUBMIT, TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { formatAmountInput, parseAmount } from '@/lib/matches/fee'
import { cn } from '@/lib/utils'

type Props = {
    matchId: string
    /** 버튼 이름 — 시작 전 「정산 시작」, 시작 뒤 「금액 변경」 */
    label: string
    /** 미리 채울 1인당 금액(코트비 ÷ 지금 인원, 또는 지금 금액) */
    initialAmount: number | null
    /** 내 정산 계좌의 가린 한 줄 — 무엇이 참가자에게 열리는지 누르기 전에 본다. null = 계좌를 아직 안 적었다 */
    accountLine: string | null
    /** 이미 시작한 정산을 고치는가 — 성공 문구가 다르다 */
    restart?: boolean
}

/**
 * 「참가자」 제목 오른쪽, 호스트의 정산 버튼 **하나**(12-10) — 칸 하나짜리 팝업(1인당 금액).
 * 누르면 그 금액이 모두에게 고정되어 보이고, 참가 회원이 내 정산 계좌를 복사할 수 있게 된다.
 * 마감 버튼은 없다 — 계좌는 모두 정산을 마치거나 매칭이 끝나고 7일이 지나면 저절로 닫힌다.
 * 정산 계좌가 없으면 같은 팝업이 금액 칸 대신 등록하러 가는 길을 보인다.
 * 팝업의 저장 버튼은 누르는 동안 글자가 바뀐다 — 버튼의 뜻대로 「시작하는 중...」·「바꾸는 중...」(12-14, docs/design-system.md §8).
 */
export function SettlementStartButton({ matchId, label, initialAmount, accountLine, restart = false }: Props) {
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

    const trigger = <ActionButton size="sm" onClick={() => { setError(null); setValue(initialText); setOpen(true) }}>{label}</ActionButton>
    if (!accountLine) {
        return (
            <>
                {trigger}
                <AppDialog
                    open={open} onOpenChange={setOpen} title="정산 계좌를 먼저 등록해 주세요"
                    description="코트비를 받을 계좌를 내 정보에 적어 두면 정산을 시작할 수 있습니다. 계좌는 정산하는 동안 이 매칭의 참가 회원만 복사할 수 있습니다."
                    footer={
                        <div className={FORM_ACTION_ROW}>
                            <ActionButton href="/profile/settings" variant="solid" size="lg" className={FORM_SUBMIT}>정산 계좌 등록</ActionButton>
                            <ActionButton size="lg" onClick={() => setOpen(false)} className={FORM_CANCEL}>취소</ActionButton>
                        </div>
                    }
                />
            </>
        )
    }
    return (
        <>
            {trigger}
            <AppDialog
                open={open} onOpenChange={setOpen} title={label}
                description="1인당 금액을 정하면 참가자 모두에게 같은 금액이 보이고, 참가 회원이 내 정산 계좌를 복사할 수 있습니다."
                footer={<FormActions submitLabel={label} pendingLabel={restart ? '바꾸는 중...' : '시작하는 중...'} onSubmit={save} onCancel={() => setOpen(false)} isPending={isPending} disabled={!value} />}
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
