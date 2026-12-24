'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { Field } from '@/components/common/field'
import { fieldClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { FormError } from '@/components/common/form-error'
import { applyClubAction, cancelClubApplicationAction } from '@/lib/actions/clubs'
import { CLUB_NOTE_MAX } from '@/lib/clubs/club'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'

type Props = {
    clubId: string
    /** 이미 신청해 두었다 — [신청 취소]를 그린다 */
    applied: boolean
    /** 정원이 찼다 — 새 신청을 받지 않는다(DB `club_full`) */
    full: boolean
}

/**
 * 공개 클럽의 가입 — [가입 신청](짧은 입력 팝업: 가입 인사 한 줄, 선택) ↔ [신청 취소].
 * 클럽장 · 운영진이 승인하면 클럽 회원이 된다(알림이 온다). 거절은 알리지 않는다 — 신청이 사라질 뿐이다.
 */
export function ClubJoinButton({ clubId, applied, full }: Props) {
    const [open, setOpen] = useState(false)
    const [note, setNote] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    function apply() {
        startTransition(async () => {
            const result = await reachable(() => applyClubAction(clubId, note))
            if (result.error) return setError(result.error)
            setOpen(false)
            setNote('')
            notify.success('가입을 신청했습니다')
        })
    }

    function cancel() {
        startTransition(async () => {
            const result = await reachable(() => cancelClubApplicationAction(clubId))
            if (result.error) notify.info(result.error)
            else notify.success('신청을 취소했습니다')
        })
    }

    if (applied) {
        return <ActionButton size="md" variant="outline" disabled={isPending} aria-busy={isPending} onClick={cancel}>{isPending ? '취소하는 중...' : '신청 취소'}</ActionButton>
    }
    if (full) return <span className={TYPO.body2}>정원이 찼습니다</span>

    return (
        <>
            <ActionButton size="md" variant="solid" onClick={() => { setError(null); setOpen(true) }}>가입 신청</ActionButton>
            <AppDialog open={open} onOpenChange={setOpen} title="가입 신청" description="클럽장 · 운영진이 승인하면 클럽 회원이 됩니다. 승인되면 알림으로 알려 드립니다.">
                <div className="space-y-4">
                    <Field id="club-apply-note" label="가입 인사" optional message={`${note.length}/${CLUB_NOTE_MAX}자`}>
                        <textarea
                            id="club-apply-note" rows={3} value={note} maxLength={CLUB_NOTE_MAX}
                            onChange={(e) => { setNote(e.target.value); setError(null) }} placeholder="클럽장 · 운영진에게 한마디 남겨 주세요"
                            className={fieldClass({ multiline: true })}
                        />
                    </Field>
                    <FormError>{error}</FormError>
                    <FormActions submitLabel="가입 신청" pendingLabel="보내는 중..." onSubmit={apply} onCancel={() => setOpen(false)} isPending={isPending} />
                </div>
            </AppDialog>
        </>
    )
}
