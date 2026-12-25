import { ActionButton } from '@/components/common/action-button'
import { MemberAvatarLink } from '@/components/common/member-identity'
import { ProfileLink } from '@/components/common/profile-link'
import { FriendButton } from '@/components/friends/friend-button'
import { FriendRowMenu } from '@/components/friends/friend-row-menu'
import { TYPO } from '@/lib/design/tokens'
import { FRIEND_POLICY_CLOSED, type FriendState } from '@/lib/friends/friend'
import { groupIdsOf, groupNamesOf, type FriendGroup } from '@/lib/friends/groups'
import { messageHref } from '@/lib/messages/message'
import { cn } from '@/lib/utils'

type Props = {
    /** 이름은 서버가 가린 라벨이다(「닉네임(김*수)」) */
    member: { id: string; label: string; nickname: string; profileImage?: string }
    state: FriendState
    /** 새 친구 요청을 받는 회원인가(0147) — 사이가 없는데 받지 않으면 버튼 대신 한 줄이 선다 */
    accepts?: boolean
    /** 이름 옆의 작은 글자 — 「함께 3게임」 */
    note?: string
    /** 버튼을 눌러 사이가 바뀐 뒤(친구 찾기의 검색 결과가 다시 읽는다) */
    onChanged?: () => void
    /** 내 그룹 전부(0158) — **친구 목록의 줄에만** 온다. 오면 이름 아래에 든 그룹이 서고 버튼은 [쪽지] + 「⋯」(그룹 지정 · 친구 해제)가 된다 */
    groups?: FriendGroup[]
}

/**
 * 친구 화면의 한 줄 — 아바타 · 이름(누르면 그 사람의 통계) │ 버튼. 친구 줄에는 [쪽지]가 함께 선다.
 * 친구 목록 · 받은 요청 · 보낸 요청과 **친구 찾기**(검색 결과 · 함께 친 회원, 0157)가 같은 줄이다 — 사이(`state`)가 버튼을 정한다.
 * 친구 목록의 줄(`groups`가 온다, 0158)은 [친구 해제]가 「⋯」 메뉴로 들어가고 이름 아래에 그 친구가 든 그룹이 선다.
 */
export function FriendRow({ member, state, accepts = true, note, onChanged, groups }: Props) {
    const name = member.nickname || member.label
    const groupNames = groups ? groupNamesOf(groups, member.id) : null
    return (
        <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
            <MemberAvatarLink member={{ id: member.id, label: member.label, nickname: member.nickname, profileImage: member.profileImage, deleted: false }} />
            <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex min-w-0 items-baseline gap-2">
                    <ProfileLink userId={member.id} className={cn(TYPO.body2Strong, 'min-w-0 truncate')}>{member.label}</ProfileLink>
                    {note && <span className={cn(TYPO.caption, 'shrink-0')}>{note}</span>}
                </span>
                {groupNames && <span className={cn(TYPO.caption, 'truncate')}><span className="sr-only">그룹 </span>{groupNames}</span>}
            </span>
            <span className="ml-auto inline-flex items-center gap-2">
                {state === 'friends' && <ActionButton href={messageHref(member.id)} size="sm" variant="outline" aria-label={`${name}에게 쪽지`}>쪽지</ActionButton>}
                {state === 'friends' && groups ? (
                    <FriendRowMenu friendId={member.id} name={name} groups={groups.map((g) => ({ id: g.id, name: g.name }))} groupIds={groupIdsOf(groups, member.id)} />
                ) : state === 'none' && !accepts
                    ? <span className={TYPO.caption}>{FRIEND_POLICY_CLOSED}</span>
                    : <FriendButton userId={member.id} name={name} state={state} onChanged={onChanged} />}
            </span>
        </li>
    )
}
