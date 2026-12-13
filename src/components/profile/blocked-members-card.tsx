import { DeletedBadge } from '@/components/common/deleted-badge'
import { UserAvatar } from '@/components/common/user-avatar'
import { BlockButton } from '@/components/profile/block-button'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import type { BlockedMember } from '@/lib/queries/blocks'
import { cn } from '@/lib/utils'

/** 내 정보의 「차단한 회원」 — 차단한 사람이 있을 때만 그린다. 줄마다 [차단 해제] */
export function BlockedMembersCard({ members }: { members: BlockedMember[] }) {
    if (members.length === 0) return null
    return (
        <div className={cn(CARD_BASE, 'p-5 sm:p-6')}>
            <h2 className={TYPO.h4}>차단한 회원 {members.length}</h2>
            <p className={cn(TYPO.caption, 'mt-1 break-keep')}>서로의 글·댓글이 보이지 않고 쪽지를 주고받을 수 없습니다. 매칭에서는 그대로 만납니다.</p>
            <ul className="mt-3 divide-y divide-border">
                {members.map((m) => (
                    <li key={m.id} className="flex items-center gap-2.5 py-2.5">
                        <UserAvatar name={m.label} nickname={m.nickname} image={m.profileImage} userId={m.id} size="md" />
                        <span className={cn(TYPO.body2Strong, 'min-w-0 flex-1 truncate')}>{m.label}</span>
                        {m.deleted && <DeletedBadge />}
                        <BlockButton userId={m.id} name={m.label} blocked />
                    </li>
                ))}
            </ul>
        </div>
    )
}
