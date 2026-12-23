'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { FormActions } from '@/components/common/form-actions'
import { TextField } from '@/components/common/text-field'
import { markRacketRestrungAction } from '@/lib/actions/rackets'
import { notify } from '@/lib/feedback/notify'
import { validateStrungDate } from '@/lib/rackets/racket'

/**
 * [교체 완료] — 줄을 간 날짜 하나만 받는 짧은 팝업. 저장하면 날 수는 그날부터, 게임 수는 다음 날부터 다시 센다(그날 이미 친 게임이 새 줄에 섞이지 않게 — 12-24).
 * 줄 종류 · 이름 · 텐션을 바꿨으면 [수정]에서 고친다(팝업은 칸 한둘까지).
 */
export function RestringButton({ racketId, racketName, today }: { racketId: string; racketName: string; today: string }) {
    const [open, setOpen] = useState(false)
    const [date, setDate] = useState(today)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    function submit() {
        const invalid = validateStrungDate(date, today)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const result = await reachable(() => markRacketRestrungAction(racketId, date))
            if (result.error) return setError(result.error)
            setOpen(false)
            notify.success('교체를 기록했습니다')
        })
    }

    return (
        <>
            <ActionButton size="sm" onClick={() => { setDate(today); setError(null); setOpen(true) }}>교체 완료</ActionButton>
            <AppDialog
                open={open} onOpenChange={setOpen} title="스트링 교체 완료"
                description={`「${racketName}」의 줄을 간 날짜를 고르면 다시 셉니다. 게임 수는 그 다음 날 친 게임부터 셉니다.`}
                footer={<FormActions submitLabel="교체 완료" pendingLabel="기록하는 중..." onSubmit={submit} onCancel={() => setOpen(false)} isPending={pending} />}
            >
                <TextField
                    id={`restring-${racketId}`} label="줄을 간 날" type="date" value={date} max={today}
                    onChange={(e) => { setDate(e.target.value); setError(null) }}
                    message={error ?? '줄 종류나 텐션을 바꿨으면 [수정]에서 고쳐 주세요.'} messageTone={error ? 'destructive' : 'muted'}
                />
            </AppDialog>
        </>
    )
}
