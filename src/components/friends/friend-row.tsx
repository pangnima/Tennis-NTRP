import { ActionButton } from '@/components/common/action-button'
import { MemberAvatarLink } from '@/components/common/member-identity'
import { ProfileLink } from '@/components/common/profile-link'
import { FriendButton } from '@/components/friends/friend-button'
import { TYPO } from '@/lib/design/tokens'
import type { FriendState } from '@/lib/friends/friend'
import { messageHref } from '@/lib/messages/message'
import type { FriendMember } from '@/lib/queries/friends'
import { cn } from '@/lib/utils'

/**
 * 친구 화면의 한 줄 — 아바타 · 이름(누르면 그 사람의 통계) │ 버튼. 친구 줄에는 [쪽지]가 함께 선다.
 * 이름은 서버가 가린 라벨이다(「닉네임(김*수)」).
 */
export function FriendRow({ member, state }: { member: FriendMember; state: FriendState }) {
    const name = member.nickname || member.label
    return (
        <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
            <MemberAvatarLink member={{ id: member.id, label: member.label, nickname: member.nickname, profileImage: member.profileImage, deleted: false }} />
            <ProfileLink userId={member.id} className={cn(TYPO.body2Strong, 'min-w-0 flex-1 truncate')}>{member.label}</ProfileLink>
            <span className="ml-auto inline-flex items-center gap-2">
                {state === 'friends' && <ActionButton href={messageHref(member.id)} size="sm" variant="outline" aria-label={`${name}에게 쪽지`}>쪽지</ActionButton>}
                <FriendButton userId={member.id} name={name} state={state} />
            </span>
        </li>
    )
}
