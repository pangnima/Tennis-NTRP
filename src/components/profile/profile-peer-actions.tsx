import { ActionButton } from '@/components/common/action-button'
import { FriendButton } from '@/components/friends/friend-button'
import { BlockButton } from '@/components/profile/block-button'
import type { FriendState } from '@/lib/friends/friend'
import { messageHref } from '@/lib/messages/message'

type Props = { userId: string; name: string; blocked: boolean; messageOpen: boolean; friendState: FriendState }

/**
 * 남의 프로필 머리의 행동 — 친구 버튼(0144 — 내가 차단한 사람에게는 없다) · [쪽지](차단했거나 상대가 받지 않으면 없다) · [차단]/[차단 해제]
 */
export function ProfilePeerActions({ userId, name, blocked, messageOpen, friendState }: Props) {
    return (
        <>
            {!blocked && <FriendButton userId={userId} name={name} state={friendState} />}
            {!blocked && messageOpen && <ActionButton href={messageHref(userId)} size="sm" variant="outline">쪽지</ActionButton>}
            <BlockButton userId={userId} name={name} blocked={blocked} />
        </>
    )
}
