'use client'

import { useRef, useState } from 'react'
import { useNavigate } from '@/components/common/navigation-feedback'

import { TOUCH_Y } from '@/components/common/action-button-class'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { useActionRun } from '@/components/matches/use-action-run'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { setUserBlockAction } from '@/lib/actions/blocks'
import { requestFriendAction } from '@/lib/actions/friends'
import { BLOCKED_TOAST, blockConfirm } from '@/lib/community/block'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { requestedToast } from '@/lib/friends/friend'
import { cn } from '@/lib/utils'

type Props = {
    userId: string
    /** 화면에 보이는 이름 — 「닉네임(김*수)」 */
    label: string
    /** 확인 팝업이 부르는 이름 */
    name: string
    /** 쪽지를 보낼 주소 — null이면 항목이 없다(이미 그 대화 안 · 상대가 쪽지를 받지 않음) */
    messageHref: string | null
    /** 차단한 뒤 갈 곳 — 그 사람의 글 화면이면 목록으로(글이 안 보이게 된다). 없으면 그 자리에 남는다 */
    afterBlock?: string
    /** 트리거 글자의 단계 — 놓인 자리가 정한다 */
    className?: string
}

const ITEM = 'cursor-pointer px-3 py-2 text-body2 pointer-coarse:min-h-11'

/**
 * 회원 이름 메뉴 — 이름을 누르면 그 자리에 **사람에게 하는 일**이 뜬다: 「쪽지 보내기」 · 「친구 요청」(0144) · 「차단하기」.
 * 글에 하는 일(신고 · 수정 · 삭제)은 여기 넣지 않는다 — 그 글 옆의 버튼이 맡는다(docs/design-system.md §7).
 * 차단은 한 번 묻는다. 메뉴 항목을 누르면 메뉴가 닫히므로 확인 팝업의 여닫기는 메뉴 밖(여기)에 둔다.
 */
export function MemberMenu({ userId, label, name, messageHref, afterBlock, className }: Props) {
    const navigate = useNavigate()
    const run = useActionRun()
    const [confirming, setConfirming] = useState(false)
    // 확인 팝업을 닫으면 포커스가 이름으로 돌아온다(팝업을 연 메뉴 항목은 이미 사라졌다)
    const triggerRef = useRef<HTMLButtonElement>(null)

    async function block(): Promise<string | null> {
        const failed = await run(() => setUserBlockAction(userId, true), afterBlock)
        if (!failed) notify.success(BLOCKED_TOAST)
        return failed
    }

    // 친구 요청(0144) — 메뉴에는 오류 한 줄을 세울 자리가 없어 결과를 알림으로 말한다(이미 친구면 「서로 친구입니다」)
    async function requestFriend() {
        const result = await reachable(() => requestFriendAction(userId))
        if (result.error) notify.info(result.error)
        else notify.success(requestedToast('status' in result ? result.status : null))
    }

    return (
        <>
            <DropdownMenu>
                {/* 누름 영역(`TOUCH_Y`의 ::after)이 잘리지 않게 말줄임은 안쪽 span에 건다 */}
                <DropdownMenuTrigger ref={triggerRef} className={cn(TOUCH_Y, 'inline-flex min-h-6 min-w-0 max-w-full cursor-pointer items-center rounded-sm text-left hover:underline data-popup-open:underline', className)}>
                    <span className="min-w-0 truncate">{label}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-auto min-w-36">
                    {messageHref && <DropdownMenuItem className={ITEM} onClick={() => navigate(messageHref)}>쪽지 보내기</DropdownMenuItem>}
                    <DropdownMenuItem className={ITEM} onClick={requestFriend}>친구 요청</DropdownMenuItem>
                    <DropdownMenuItem className={ITEM} variant="destructive" onClick={() => setConfirming(true)}>차단하기</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <ConfirmDialog open={confirming} onOpenChange={setConfirming} tone="destructive" onConfirm={block} finalFocus={triggerRef} {...blockConfirm(name)} />
        </>
    )
}
