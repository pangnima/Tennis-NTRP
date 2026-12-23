'use client'

import { reachable } from '@/lib/feedback/reachable'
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
import { BANK_OPTIONS, normalizeAccountNumber, PAY_LINK_MAX, PAYOUT_HOLDER_MAX, validatePayLink, validatePayoutAccount, type PayoutForm } from '@/lib/profile/payout-account'
import { cn } from '@/lib/utils'

const EMPTY: PayoutForm = { bank: '', accountNumber: '', holder: '', payLink: '' }

/**
 * 내 정보의 「정산 계좌」 카드(0120) — 코트비를 받을 계좌를 한 번 적어 둔다(선택). 카드 하나 = 폼 하나 = 액션 하나.
 * 저장만으로는 어디에도 보이지 않는다 — 내가 연 매칭에서 [정산 시작]을 눌렀을 때 그 매칭의 참가 회원에게만 보인다.
 * 칸은 controlled(서버 오류 뒤에도 남는다), 저장·삭제는 화면이 그대로라 토스트로 알린다.
 */
export function PayoutAccountCard({ initial }: { initial: PayoutForm | null }) {
    const [values, setValues] = useState<PayoutForm>(initial ?? EMPTY)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    const saved = initial !== null
    // 번호는 숫자만 견준다 — 하이픈을 넣어 저장하면 DB는 숫자만 돌려줘 글자 그대로는 늘 「바뀐 것」이 된다
    const dirty = !initial || initial.bank !== values.bank || initial.holder !== values.holder.trim()
        || initial.accountNumber !== normalizeAccountNumber(values.accountNumber) || initial.payLink !== values.payLink.trim()

    function save() {
        const invalid = validatePayoutAccount(values)
        if (invalid) return setError(invalid)
        const link = validatePayLink(values.payLink)
        if (!link.ok) return setError(link.message)
        startTransition(async () => {
            const result = await reachable(() => savePayoutAccountAction(values))
            setError(result.error)
            if (result.error) return
            notify.success('정산 계좌를 저장했습니다')
        })
    }

    async function remove(): Promise<string | null> {
        const result = await reachable(() => deletePayoutAccountAction())
        if (result.error) return result.error
        setValues(EMPTY)
        setError(null)
        notify.success('정산 계좌를 지웠습니다')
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
            {/* 송금 링크(0140, 선택) — 참가자의 [토스로 보내기]가 여는 주소. 보이는 조건은 계좌와 같다(참가 회원 · 정산 중) */}
            <TextField
                id="payout_link" label="송금 링크 (선택)" placeholder="https://toss.me/내아이디" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false}
                maxLength={PAY_LINK_MAX} message="토스·카카오페이 받기 링크를 넣으면 참가자가 버튼 한 번으로 앱을 엽니다."
                value={values.payLink} onChange={(e) => { const payLink = e.target.value; setValues((prev) => ({ ...prev, payLink })); setError(null) }}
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
