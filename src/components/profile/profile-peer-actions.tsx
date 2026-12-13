import { ActionButton } from '@/components/common/action-button'
import { BlockButton } from '@/components/profile/block-button'
import { messageHref } from '@/lib/messages/message'

/** 남의 프로필 머리의 행동 — [쪽지](차단했거나 상대가 받지 않으면 없다) · [차단]/[차단 해제] */
export function ProfilePeerActions({ userId, name, blocked, messageOpen }: { userId: string; name: string; blocked: boolean; messageOpen: boolean }) {
    return (
        <>
            {!blocked && messageOpen && <ActionButton href={messageHref(userId)} size="sm" variant="outline">쪽지</ActionButton>}
            <BlockButton userId={userId} name={name} blocked={blocked} />
        </>
    )
}
