import { ActionButton } from '@/components/common/action-button'
import { FriendButton } from '@/components/friends/friend-button'
import { BlockButton } from '@/components/profile/block-button'
import type { FriendState } from '@/lib/friends/friend'
import { messageHref } from '@/lib/messages/message'

type Props = { userId: string; name: string; blocked: boolean; messageOpen: boolean; friendState: FriendState; friendOpen: boolean }

/**
 * 남의 프로필 머리의 행동 — 친구 버튼(0144 — 내가 차단한 사람 · 요청을 받지 않는 사람(0147)에게는 없다) · [쪽지](차단했거나 상대가 받지 않으면 없다) · [차단]/[차단 해제]
 */
export function ProfilePeerActions({ userId, name, blocked, messageOpen, friendState, friendOpen }: Props) {
    // 요청을 받지 않는 회원(0147)에게는 [친구 요청]을 그리지 않는다 — 이미 요청이 오갔거나 친구인 사이의 버튼은 그대로다
    const showFriend = !blocked && (friendOpen || friendState !== 'none')
    return (
        <>
            {showFriend && <FriendButton userId={userId} name={name} state={friendState} />}
            {!blocked && messageOpen && <ActionButton href={messageHref(userId)} size="sm" variant="outline">쪽지</ActionButton>}
            <BlockButton userId={userId} name={name} blocked={blocked} />
        </>
    )
}
