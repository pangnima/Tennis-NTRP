import { MemberMenu } from '@/components/common/member-menu'
import { ProfileLink } from '@/components/common/profile-link'
import { UserAvatar } from '@/components/common/user-avatar'
import { cn } from '@/lib/utils'

/** 화면에 서는 한 사람 — 글쓴이(`PostAuthor`)·쪽지 상대(`MessagePeer`)가 이 모양이다. `label`은 서버가 가린 「닉네임(김*수)」 */
export type MemberRef = { id: string; label: string; nickname: string; profileImage?: string; deleted: boolean }

const UNKNOWN = '알 수 없음'

/** 아바타 — 남아 있는 회원이면 그 사람의 통계로 가는 링크다(이름이 메뉴가 된 자리에서 통계로 가는 길) */
export function MemberAvatarLink({ member, size = 'md' }: { member: MemberRef | null; size?: 'sm' | 'md' }) {
    const label = member?.label ?? UNKNOWN
    const avatar = <UserAvatar name={label} nickname={member?.nickname} image={member?.profileImage} userId={member?.id} size={size} />
    if (!member || member.deleted) return avatar
    return (
        <ProfileLink userId={member.id} className="shrink-0 rounded-full">
            <span aria-hidden>{avatar}</span>
            <span className="sr-only">{label} 통계 보기</span>
        </ProfileLink>
    )
}

type NameProps = {
    member: MemberRef | null
    /** 내 이름이면 메뉴 없이 내 통계로 가는 링크 */
    mine: boolean
    /** 「쪽지 보내기」가 갈 곳 — null이면 그 항목이 없다 */
    messageHref: string | null
    afterBlock?: string
    /** 메뉴 없이 글자만(이미 차단한 상대 — 푸는 손은 옆의 버튼이다) */
    plain?: boolean
    /** 글자의 단계 */
    className?: string
}

/**
 * 이름 — 남의 이름은 **메뉴**(`MemberMenu`: 쪽지 보내기 · 차단하기), 내 이름은 내 통계 링크, 탈퇴했거나 없는 사람은 글자만.
 * 글 머리 · 댓글 줄 · 쪽지 화면 머리가 같은 조각을 쓴다.
 */
export function MemberName({ member, mine, messageHref, afterBlock, plain = false, className }: NameProps) {
    const label = member?.label ?? UNKNOWN
    if (!member || member.deleted || plain) return <span className={cn(className, 'min-w-0 truncate')}>{label}</span>
    if (mine) return <ProfileLink userId={member.id} className={cn(className, 'min-w-0 truncate hover:underline')}>{label}</ProfileLink>
    return (
        <MemberMenu
            userId={member.id} label={label} name={member.nickname || label}
            messageHref={messageHref} afterBlock={afterBlock} className={className}
        />
    )
}
