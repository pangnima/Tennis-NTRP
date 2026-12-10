'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { EnumSelect } from '@/components/common/enum-select'
import { Field } from '@/components/common/field'
import { FormError } from '@/components/common/form-error'
import { TextField } from '@/components/common/text-field'
import { deletePayoutAccountAction, savePayoutAccountAction } from '@/lib/actions/payout-account'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { BANK_OPTIONS, normalizeAccountNumber, PAYOUT_HOLDER_MAX, validatePayoutAccount, type PayoutAccount } from '@/lib/profile/payout-account'
import { cn } from '@/lib/utils'

const EMPTY: PayoutAccount = { bank: '', accountNumber: '', holder: '' }

/**
 * 내 정보의 「정산 계좌」 카드(0120) — 코트비를 받을 계좌를 한 번 적어 둔다(선택). 카드 하나 = 폼 하나 = 액션 하나.
 * 저장만으로는 어디에도 보이지 않는다 — 내가 연 매칭에서 [정산 시작]을 눌렀을 때 그 매칭의 참가 회원에게만 보인다.
 * 칸은 controlled(서버 오류 뒤에도 남는다), 저장·삭제는 화면이 그대로라 토스트로 알린다.
 */
export function PayoutAccountCard({ initial }: { initial: PayoutAccount | null }) {
    const router = useRouter()
    const [values, setValues] = useState<PayoutAccount>(initial ?? EMPTY)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    const saved = initial !== null
    // 번호는 숫자만 견준다 — 하이픈을 넣어 저장하면 DB는 숫자만 돌려줘 글자 그대로는 늘 「바뀐 것」이 된다
    const dirty = !initial || initial.bank !== values.bank || initial.holder !== values.holder.trim()
        || initial.accountNumber !== normalizeAccountNumber(values.accountNumber)

    function save() {
        const invalid = validatePayoutAccount(values)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const result = await savePayoutAccountAction(values)
            setError(result.error)
            if (result.error) return
            notify.success('정산 계좌를 저장했습니다')
            router.refresh()
        })
    }

    async function remove(): Promise<string | null> {
        const result = await deletePayoutAccountAction()
        if (result.error) return result.error
        setValues(EMPTY)
        setError(null)
        notify.success('정산 계좌를 지웠습니다')
        router.refresh()
        return null
    }

    return (
        <form className={cn(CARD_BASE, 'p-5 sm:p-6 space-y-4')} onSubmit={(e) => { e.preventDefault(); save() }}>
            <div>
                <h2 className={TYPO.h4}>정산 계좌 <span className={cn(TYPO.caption, 'font-normal')}>(선택)</span></h2>
                <p className={cn(TYPO.caption, 'mt-1 break-keep')}>
                    코트비를 받을 계좌입니다. 적어 두기만 해서는 어디에도 보이지 않고, 내가 연 매칭에서 [정산 시작]을 누르면 그 매칭의 참가 회원에게만 정산하는 동안 보입니다.
                </p>
            </div>

            <Field label="은행">
                <EnumSelect
                    value={values.bank} options={BANK_OPTIONS} placeholder="은행 선택" ariaLabel="은행"
                    onValueChange={(bank) => { setValues((prev) => ({ ...prev, bank })); setError(null) }}
                />
            </Field>
            <TextField
                id="payout_number" label="계좌번호" placeholder="숫자와 하이픈(-)" inputMode="numeric" autoComplete="off" maxLength={24}
                value={values.accountNumber} onChange={(e) => { const accountNumber = e.target.value; setValues((prev) => ({ ...prev, accountNumber })); setError(null) }}
            />
            <TextField
                id="payout_holder" label="예금주" placeholder="통장에 적힌 이름" autoComplete="off" maxLength={PAYOUT_HOLDER_MAX}
                value={values.holder} onChange={(e) => { const holder = e.target.value; setValues((prev) => ({ ...prev, holder })); setError(null) }}
            />

            <FormError>{error}</FormError>

            <div className="flex items-center gap-2">
                <ActionButton variant="outline" size="lg" type="submit" disabled={pending || !dirty} className="flex-1">
                    {pending ? '저장 중...' : saved ? '정산 계좌 변경' : '정산 계좌 저장'}
                </ActionButton>
                {saved && (
                    <ConfirmButton
                        size="lg" variant="danger" tone="destructive" title="정산 계좌를 지울까요?" confirmLabel="삭제"
                        description="정산 중인 매칭에서도 곧바로 보이지 않게 됩니다." onConfirm={remove}
                    >
                        삭제
                    </ConfirmButton>
                )}
            </div>
        </form>
    )
}
