'use client'

import { useRef, useState } from 'react'

import { actionButtonClass } from '@/components/common/action-button-class'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { useActionRun } from '@/components/matches/use-action-run'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { removeClubMemberAction, setClubRoleAction } from '@/lib/actions/clubs'
import { CLUB_MEMBER_ACTION_LABEL, removeClubMemberConfirm, transferClubOwnerConfirm, type ClubMemberAction } from '@/lib/clubs/club'
import { notify } from '@/lib/feedback/notify'

/** 메뉴 항목 — `MemberMenu`와 같은 모양(글자만 · 손가락 기기에서 44px) */
const ITEM = 'cursor-pointer px-3 py-2 text-body2 pointer-coarse:min-h-11'
const ROLE_DONE = { promote: '운영진으로 지정했습니다', demote: '운영진에서 해제했습니다' } as const

type Props = {
    clubId: string
    userId: string
    /** 확인 팝업이 부르는 이름 — 서버가 가린 라벨 */
    name: string
    /** 이 줄에 내가 할 수 있는 일(`clubMemberActions`) — 비어 있으면 호출부가 메뉴를 그리지 않는다 */
    actions: ClubMemberAction[]
}

/**
 * 명단 줄의 「⋯」 메뉴 — 자격 있는 사람에게만 선다: 운영진은 회원의 [내보내기], 클럽장은 [운영진 지정]/[운영진 해제] · [클럽장 넘기기] · [내보내기].
 * 역할 지정 · 해제는 바로 바뀌고(되돌리기 쉽다), 넘기기 · 내보내기는 한 번 묻는다. 메뉴에는 오류 한 줄을 세울 자리가 없어 결과를 알림으로 말한다.
 */
export function ClubMemberMenu({ clubId, userId, name, actions }: Props) {
    const run = useActionRun()
    const [confirming, setConfirming] = useState<'transfer' | 'remove' | null>(null)
    // 확인 팝업을 닫으면 포커스가 메뉴 버튼으로 돌아온다(팝업을 연 메뉴 항목은 이미 사라졌다)
    const trigger = useRef<HTMLButtonElement>(null)

    async function setRole(action: 'promote' | 'demote') {
        const failed = await run(() => setClubRoleAction(clubId, userId, action === 'promote' ? 'officer' : 'member'))
        if (failed) notify.info(failed)
        else notify.success(ROLE_DONE[action])
    }

    function pick(action: ClubMemberAction) {
        if (action === 'promote' || action === 'demote') void setRole(action)
        else setConfirming(action)
    }

    const confirm = confirming === 'transfer' ? transferClubOwnerConfirm(name) : removeClubMemberConfirm(name)
    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger ref={trigger} aria-label={`${name} 관리`} className={actionButtonClass({ size: 'sm', variant: 'ghost', square: true })}>
                    ⋯
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-auto min-w-36">
                    {actions.map((action) => (
                        <DropdownMenuItem key={action} className={ITEM} variant={action === 'remove' ? 'destructive' : 'default'} onClick={() => pick(action)}>
                            {CLUB_MEMBER_ACTION_LABEL[action]}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            <ConfirmDialog
                open={confirming !== null} onOpenChange={(open) => { if (!open) setConfirming(null) }} finalFocus={trigger}
                {...confirm} tone={confirming === 'remove' ? 'destructive' : 'default'}
                onConfirm={() => run(() => (confirming === 'transfer' ? setClubRoleAction(clubId, userId, 'owner') : removeClubMemberAction(clubId, userId)))}
            />
        </>
    )
}
