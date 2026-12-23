'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { changeEmailAction } from '@/lib/actions/profile'
import { notify } from '@/lib/feedback/notify'

/**
 * 내 정보의 [이메일 변경] — 새 이메일 + 현재 비밀번호 두 칸(짧은 입력 팝업). 바로 바뀌지 않는다 — 새 주소로 간
 * 확인 메일의 링크를 눌러야 바뀐다(그 전까지 카드에는 지금 주소가 그대로 보인다).
 * 보냈다는 것은 화면이 그대로라 토스트, 오류는 칸 아래 한 줄.
 */
export function EmailChangeButton() {
    const [open, setOpen] = useState(false)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    function openDialog() {
        setEmail('')
        setPassword('')
        setError(null)
        setOpen(true)
    }

    function save() {
        startTransition(async () => {
            const result = await reachable(() => changeEmailAction(email, password))
            if (result.error) return setError(result.error)
            setOpen(false)
            notify.success('새 주소로 확인 메일을 보냈습니다. 메일의 링크를 누르면 바뀝니다')
        })
    }

    return (
        <>
            <ActionButton size="sm" onClick={openDialog}>이메일 변경</ActionButton>
            <AppDialog
                open={open} onOpenChange={setOpen} title="이메일 변경"
                description="새 주소로 확인 메일을 보냅니다. 메일의 링크를 눌러야 바뀝니다."
                footer={<FormActions submitLabel="확인 메일 보내기" pendingLabel="보내는 중..." onSubmit={save} onCancel={() => setOpen(false)} isPending={isPending} disabled={!email || !password} />}
            >
                <div className="space-y-3">
                    <input
                        type="email" aria-label="새 이메일" placeholder="새 이메일" autoComplete="email"
                        value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass()}
                    />
                    <input
                        type="password" aria-label="현재 비밀번호" placeholder="현재 비밀번호" autoComplete="current-password"
                        value={password} onChange={(e) => setPassword(e.target.value)} className={fieldClass()}
                    />
                    {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
                </div>
            </AppDialog>
        </>
    )
}
