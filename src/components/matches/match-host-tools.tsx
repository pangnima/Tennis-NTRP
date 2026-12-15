'use client'

import { useRef, useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { actionButtonClass } from '@/components/common/action-button-class'
import { AppDialog } from '@/components/common/app-dialog'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { MatchInviteDialog } from '@/components/matches/match-invite-dialog'
import { useActionRun } from '@/components/matches/use-action-run'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { setMatchClosedAction, setMatchPasswordAction } from '@/lib/actions/matches'
import { notify } from '@/lib/feedback/notify'
import { MATCH_PASSWORD_MAX } from '@/lib/matches/password'

type Props = {
    matchId: string
    viewerId: string
    memberIds: string[]
    /** 초대 링크 토큰 — 호스트에게만 온다 */
    inviteToken: string | null
    isListed: boolean
    /** 모집 마감 중(0101) */
    closed: boolean
    /** 대기 중 참가 신청 수 — [모집 마감] 확인 문구 */
    applicantCount: number
}

/** 메뉴 항목 — `MemberMenu`와 같은 모양(글자만 · 손가락 기기에서 44px) */
const ITEM = 'cursor-pointer px-3 py-2 text-body2 pointer-coarse:min-h-11'

/**
 * 「참가자」 제목 옆(버튼 줄은 `MatchMembersHeader`가 깐다 — 여기는 버튼만 낸다) — **호스트만** 누가 들어오느냐를 다룬다(0099: 참가자가 링크로 승인을 우회하지 않게).
 * [모집 마감]/[마감 해제] · [회원 초대]·[초대 링크 복사](신청 없이 바로 참가) · 비공개 매칭은 [비밀번호 변경](해시라 다시 볼 수는 없다).
 * 마감 중에는 [초대 링크 복사]를 숨긴다 — 링크 입장도 막혀 있어 건네면 헛걸음이다(직접 초대는 된다).
 *
 * **좁은 화면은 넷을 하나의 「⋯ 관리」 메뉴로 접는다**(12-15) — 384px 폭에서 제목 아래 두 줄로 붙던 것을 한 버튼으로 줄인다.
 * 여는 팝업(회원 초대·비밀번호 변경·모집 마감 확인)은 한 벌만 두고 두 자리(버튼 · 메뉴 항목)가 함께 연다.
 * 정산의 [계좌 복사]·[정산 시작/금액 변경]은 여기 없다 — 사람을 다루는 손이 아니라 돈을 다루는 손이라 제자리에 그대로 선다.
 */
export function MatchHostTools({ matchId, viewerId, memberIds, inviteToken, isListed, closed, applicantCount }: Props) {
    const run = useActionRun()
    const [pending, startTransition] = useTransition()
    const [inviteOpen, setInviteOpen] = useState(false)
    const [passwordOpen, setPasswordOpen] = useState(false)
    const [confirmClose, setConfirmClose] = useState(false)
    // 메뉴 항목이 연 팝업은 돌아갈 항목이 이미 사라진다 — 닫은 뒤 포커스는 메뉴 버튼으로
    const menuButton = useRef<HTMLButtonElement>(null)

    async function copyLink() {
        if (!inviteToken) return
        await navigator.clipboard.writeText(`${window.location.origin}/matches/join/${inviteToken}`)
        notify.success('초대 링크를 복사했습니다')
    }

    function setClosed(next: boolean) {
        startTransition(async () => { await run(() => setMatchClosedAction(matchId, next)) })
    }

    const pendingNote = applicantCount > 0 ? `대기 중인 참가 신청 ${applicantCount}명은 자동으로 취소되고 알림이 갑니다. ` : ''

    return (
        <>
            {/* 넓은 화면 — 버튼이 제자리에 그대로 */}
            <div className="hidden items-center gap-2 md:flex">
                {closed
                    ? <ActionButton size="sm" disabled={pending} onClick={() => setClosed(false)}>{pending ? '해제하는 중...' : '마감 해제'}</ActionButton>
                    : <ActionButton size="sm" onClick={() => setConfirmClose(true)}>모집 마감</ActionButton>}
                <ActionButton size="sm" onClick={() => setInviteOpen(true)}>회원 초대</ActionButton>
                {inviteToken && !closed && <ActionButton size="sm" onClick={copyLink}>초대 링크 복사</ActionButton>}
                {!isListed && <ActionButton size="sm" onClick={() => setPasswordOpen(true)}>비밀번호 변경</ActionButton>}
            </div>

            {/* 좁은 화면 — 하나의 「⋯ 관리」 메뉴로 접는다 */}
            <div className="md:hidden">
                <DropdownMenu>
                    <DropdownMenuTrigger ref={menuButton} aria-label="매칭 관리" className={actionButtonClass({ size: 'sm' })}>
                        ⋯ 관리
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-auto min-w-40">
                        {closed
                            ? <DropdownMenuItem className={ITEM} disabled={pending} onClick={() => setClosed(false)}>마감 해제</DropdownMenuItem>
                            : <DropdownMenuItem className={ITEM} onClick={() => setConfirmClose(true)}>모집 마감</DropdownMenuItem>}
                        <DropdownMenuItem className={ITEM} onClick={() => setInviteOpen(true)}>회원 초대</DropdownMenuItem>
                        {inviteToken && !closed && <DropdownMenuItem className={ITEM} onClick={copyLink}>초대 링크 복사</DropdownMenuItem>}
                        {!isListed && <DropdownMenuItem className={ITEM} onClick={() => setPasswordOpen(true)}>비밀번호 변경</DropdownMenuItem>}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <MatchInviteDialog matchId={matchId} viewerId={viewerId} memberIds={memberIds} open={inviteOpen} onOpenChange={setInviteOpen} />
            <PasswordChangeDialog matchId={matchId} open={passwordOpen} onOpenChange={setPasswordOpen} />
            <ConfirmDialog
                open={confirmClose} onOpenChange={setConfirmClose} finalFocus={menuButton}
                title="모집을 마감할까요?" confirmLabel="모집 마감"
                description={`${pendingNote}새 참가 신청·비밀번호 입장·초대 링크 입장을 막습니다(직접 초대는 됩니다). 언제든 마감을 해제할 수 있습니다.`}
                onConfirm={() => run(() => setMatchClosedAction(matchId, true))}
            />
        </>
    )
}

function PasswordChangeDialog({ matchId, open, onOpenChange }: { matchId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
    const [value, setValue] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    // 다시 열 때 지난 오류를 지운다(여는 손이 밖에 있다 — 위 `MatchInviteDialog`와 같은 이유)
    const [wasOpen, setWasOpen] = useState(open)
    if (wasOpen !== open) {
        setWasOpen(open)
        if (open) setError(null)
    }

    function save() {
        startTransition(async () => {
            const result = await setMatchPasswordAction(matchId, value)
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
