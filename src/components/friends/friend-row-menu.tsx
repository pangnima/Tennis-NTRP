'use client'

import { useRef, useState } from 'react'

import { actionButtonClass } from '@/components/common/action-button-class'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { FriendGroupsDialog } from '@/components/friends/friend-groups-dialog'
import { useActionRun } from '@/components/matches/use-action-run'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { removeFriendAction } from '@/lib/actions/friends'
import { unfriendConfirm } from '@/lib/friends/friend'

/** 메뉴 항목 — `MemberMenu`와 같은 모양(글자만 · 손가락 기기에서 44px) */
const ITEM = 'cursor-pointer px-3 py-2 text-body2 pointer-coarse:min-h-11'

type Props = {
    friendId: string
    /** 팝업이 부르는 이름 — 닉네임(없으면 서버가 가린 라벨) */
    name: string
    groups: { id: string; name: string }[]
    groupIds: string[]
}

/**
 * 친구 목록 줄의 「⋯」 메뉴(0158) — [그룹 지정](체크 팝업) · [친구 해제](한 번 묻는다).
 * 친구 줄의 버튼이 [쪽지] 하나로 줄고 나머지는 여기로 들어왔다 — 줄마다 버튼 셋이 서면 좁은 화면에서 이름이 밀린다.
 */
export function FriendRowMenu({ friendId, name, groups, groupIds }: Props) {
    const run = useActionRun()
    const [assigning, setAssigning] = useState(false)
    const [confirming, setConfirming] = useState(false)
    // 팝업을 닫으면 포커스가 메뉴 버튼으로 돌아온다(팝업을 연 메뉴 항목은 이미 사라졌다)
    const trigger = useRef<HTMLButtonElement>(null)

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger ref={trigger} aria-label={`${name} 관리`} className={actionButtonClass({ size: 'sm', variant: 'ghost', square: true })}>
                    ⋯
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-auto min-w-36">
                    <DropdownMenuItem className={ITEM} onClick={() => setAssigning(true)}>그룹 지정</DropdownMenuItem>
                    <DropdownMenuItem className={ITEM} onClick={() => setConfirming(true)}>친구 해제</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <FriendGroupsDialog open={assigning} onOpenChange={setAssigning} friendId={friendId} name={name} groups={groups} groupIds={groupIds} />
            <ConfirmDialog
                open={confirming} onOpenChange={setConfirming} finalFocus={trigger}
                {...unfriendConfirm(name)} onConfirm={() => run(() => removeFriendAction(friendId))}
            />
        </>
    )
}
