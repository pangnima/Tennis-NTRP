'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { EnumSelect } from '@/components/common/enum-select'
import { Field } from '@/components/common/field'
import { fieldClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { FormError } from '@/components/common/form-error'
import type { ActionSize, ActionVariant } from '@/components/common/action-button-class'
import { reportContentAction } from '@/lib/actions/reports'
import { REPORT_KIND_LABEL, REPORT_NOTE_MAX, REPORT_REASON_LABEL, REPORT_REASONS, type ReportKind, type ReportReason } from '@/lib/community/report'
import { notify } from '@/lib/feedback/notify'

const OPTIONS = REPORT_REASONS.map((r) => ({ value: r, label: REPORT_REASON_LABEL[r] }))

type Props = { kind: ReportKind; targetId: string; size?: ActionSize; variant?: ActionVariant }

/**
 * [신고] — 글 · 댓글 · 쪽지 공용. 짧은 입력 팝업: 사유(필수) + 내용(선택). 보내면 운영자가 확인한다.
 * 화면이 그대로인 성공이라 토스트로 알린다. 내 글에는 그리지 않는다(호출부).
 */
export function ReportButton({ kind, targetId, size = 'xs', variant = 'ghost' }: Props) {
    const [open, setOpen] = useState(false)
    const [reason, setReason] = useState<ReportReason | ''>('')
    const [note, setNote] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const what = REPORT_KIND_LABEL[kind]

    function submit() {
        startTransition(async () => {
            const result = await reachable(() => reportContentAction(kind, targetId, reason, note))
            if (result.error) return setError(result.error)
            setOpen(false)
            setReason('')
            setNote('')
            notify.success('신고했습니다. 운영자가 확인합니다')
        })
    }

    return (
        <>
            <ActionButton size={size} variant={variant} aria-label={`${what} 신고`} onClick={() => { setError(null); setOpen(true) }}>신고</ActionButton>
            <AppDialog
                open={open} onOpenChange={setOpen} title={`${what} 신고`}
                description="운영자가 확인하고, 문제가 있으면 숨깁니다. 신고한 사람은 상대에게 알려지지 않습니다."
            >
                <div className="space-y-4">
                    <Field label="사유" required>
                        <EnumSelect ariaLabel="신고 사유" value={reason} onValueChange={(v) => { setReason(v); setError(null) }} options={OPTIONS} placeholder="사유를 골라 주세요" />
                    </Field>
                    <Field id={`report-note-${targetId}`} label="내용" optional>
                        <textarea
                            id={`report-note-${targetId}`} rows={3} value={note} maxLength={REPORT_NOTE_MAX}
                            onChange={(e) => setNote(e.target.value)} placeholder="운영자가 알아야 할 것이 있으면 적어 주세요"
                            className={fieldClass({ multiline: true })}
                        />
                    </Field>
                    <FormError>{error}</FormError>
                    <FormActions submitLabel="신고" pendingLabel="보내는 중..." onSubmit={submit} onCancel={() => setOpen(false)} isPending={isPending} disabled={!reason} />
                </div>
            </AppDialog>
        </>
    )
}
