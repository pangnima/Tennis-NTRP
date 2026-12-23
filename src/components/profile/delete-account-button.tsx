'use client'

import { useState, useTransition } from 'react'
import { UserX } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { ConfirmButton } from '@/components/common/confirm-button'
import { FormError } from '@/components/common/form-error'
import { PasswordField } from '@/components/common/password-field'
import { deleteAccountAction } from '@/lib/actions/auth'
import { reachableMessage } from '@/lib/feedback/reachable'
import { CARD_BASE, FORM_ACTION_ROW, FORM_CANCEL, FORM_SUBMIT, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

const WARNING = "프로필·연락처·로그인 정보가 삭제됩니다. 내가 연 매칭은 삭제되거나 모집이 마감되고, 지난 경기 기록은 '탈퇴한 회원'으로 남습니다. 다시 가입할 수 있지만 기록은 이어지지 않습니다."

/**
 * 회원 탈퇴(0115) — 되돌릴 수 없다. 비밀번호 계정은 **현재 비밀번호**를 받는 짧은 입력 팝업, 소셜 계정은 확인 팝업.
 * 성공하면 액션이 로그인 화면으로 보내므로 여기는 실패 문구만 받는다.
 * 버튼 줄은 `FormActions`를 쓰지 않는다 — 파괴적 확인은 색으로 위험을 말한다(`dangerFill`).
 */
export function DeleteAccountButton({ hasPassword }: { hasPassword: boolean }) {
    return (
        <div className={cn(CARD_BASE, 'border-destructive/30 p-5 sm:p-6')}>
            <h2 className={cn(TYPO.h4, 'text-destructive')}>회원 탈퇴</h2>
            <p className={cn(TYPO.caption, 'mt-1 break-keep')}>{WARNING}</p>
            {hasPassword ? <PasswordConfirm /> : (
                <ConfirmButton
                    size="sm" variant="dangerFill" className="mt-3" tone="destructive"
                    title="회원 탈퇴" description={<>정말 탈퇴하시겠습니까? {WARNING}</>} confirmLabel="탈퇴하기"
                    onConfirm={async () => (await deleteAccountAction())?.error ?? null}
                >
                    <UserX className="size-3.5" />
                    회원 탈퇴
                </ConfirmButton>
            )}
        </div>
    )
}

function PasswordConfirm() {
    const [open, setOpen] = useState(false)
    const [password, setPassword] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    function change(next: boolean) {
        setOpen(next)
        setPassword('')
        setError(null)
    }

    const submit = () => startTransition(async () => setError(await reachableMessage(async () => (await deleteAccountAction(password))?.error ?? null)))

    return (
        <>
            <ActionButton size="sm" variant="dangerFill" className="mt-3" onClick={() => change(true)}>
                <UserX className="size-3.5" />
                회원 탈퇴
            </ActionButton>
            <AppDialog
                open={open} onOpenChange={change} title="회원 탈퇴"
                description={<>정말 탈퇴하시겠습니까? {WARNING}</>}
                footer={(
                    <div className={FORM_ACTION_ROW}>
                        <ActionButton variant="dangerFill" size="lg" onClick={submit} disabled={!password || isPending} className={FORM_SUBMIT}>
                            {isPending ? '처리 중...' : '탈퇴하기'}
                        </ActionButton>
                        <ActionButton size="lg" onClick={() => change(false)} disabled={isPending} className={FORM_CANCEL}>취소</ActionButton>
                    </div>
                )}
            >
                <div className="space-y-3">
                    <PasswordField
                        id="delete_password" label="현재 비밀번호" placeholder="현재 비밀번호" autoComplete="current-password"
                        value={password} onChange={(e) => setPassword(e.target.value)}
                    />
                    <FormError>{error}</FormError>
                </div>
            </AppDialog>
        </>
    )
}
