'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'

import { AppDialog } from '@/components/common/app-dialog'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { setMatchPasswordAction } from '@/lib/actions/matches'
import { notify } from '@/lib/feedback/notify'
import { MATCH_PASSWORD_MAX } from '@/lib/matches/password'

/** 비공개 매칭의 [비밀번호 변경] 팝업 — 호스트 도구(`MatchHostTools`)의 버튼과 「⋯ 관리」 메뉴가 함께 연다 */
export function PasswordChangeDialog({ matchId, open, onOpenChange }: { matchId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
    const [value, setValue] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    // 다시 열 때 지난 오류를 지운다(여는 손이 밖에 있다 — `MatchInviteDialog`와 같은 이유)
    const [wasOpen, setWasOpen] = useState(open)
    if (wasOpen !== open) {
        setWasOpen(open)
        if (open) setError(null)
    }

    function save() {
        startTransition(async () => {
            const result = await reachable(() => setMatchPasswordAction(matchId, value))
            if (result.error) return setError(result.error)
            onOpenChange(false)
            setValue('')
            notify.success('비밀번호를 바꿨습니다')
        })
    }

    return (
        <AppDialog
            open={open} onOpenChange={onOpenChange} title="비밀번호 변경"
            description="이미 참가한 회원은 그대로입니다. 새 비밀번호는 다시 볼 수 없으니 바로 알려 주세요."
            footer={<FormActions submitLabel="바꾸기" pendingLabel="바꾸는 중..." onSubmit={save} onCancel={() => onOpenChange(false)} isPending={isPending} disabled={!value} />}
        >
            <input
                aria-label="새 비밀번호" placeholder="4~20자, 공백 없이" maxLength={MATCH_PASSWORD_MAX}
                value={value} onChange={(e) => setValue(e.target.value)} className={fieldClass()}
            />
            {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
        </AppDialog>
    )
}
