import { Link } from '@/components/common/app-link'

import { DeletedBadge } from '@/components/common/deleted-badge'
import { UnreadDot } from '@/components/common/unread-dot'
import { UserAvatar } from '@/components/common/user-avatar'
import { TYPO } from '@/lib/design/tokens'
import { commentStamp } from '@/lib/matches/comments'
import type { MessageThread } from '@/lib/messages/message'
import { cn } from '@/lib/utils'

/**
 * 쪽지함의 한 줄 — 상대 · 마지막 쪽지 한 줄(내가 보낸 것이면 「나: 」) · 시각. 안 읽은 대화는 이름 옆에 점(숫자는 세지 않는다).
 * 마지막 쪽지는 사용자가 적은 글이라 한 줄로 말줄임한다.
 */
export function ThreadRow({ thread }: { thread: MessageThread }) {
    const { peer } = thread
    return (
        <li>
            <Link href={`/messages/${peer.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
                <UserAvatar name={peer.label} nickname={peer.nickname} image={peer.profileImage} userId={peer.id} size="md" />
                <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                        <span className={cn(TYPO.body2Strong, 'min-w-0 truncate')}>{peer.label}</span>
                        {peer.deleted && <DeletedBadge />}
                        {thread.unread && <><UnreadDot className="size-2 ring-0" /><span className="sr-only">안 읽은 쪽지</span></>}
                        <time dateTime={thread.lastAt} className={cn(TYPO.caption, 'ml-auto shrink-0 tabular-nums')}>{commentStamp(thread.lastAt)}</time>
                    </div>
                    <p className={cn(thread.unread ? TYPO.body2 : TYPO.body2Muted, 'truncate')}>
                        {thread.lastMine && '나: '}{thread.lastBody}
                    </p>
                </div>
            </Link>
        </li>
    )
}
