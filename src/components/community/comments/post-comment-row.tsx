import type { ReactNode } from 'react'

import { CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { DeletedBadge } from '@/components/common/deleted-badge'
import { MemberAvatarLink, MemberName } from '@/components/common/member-identity'
import type { PostComment } from '@/lib/community/post'
import { TYPO } from '@/lib/design/tokens'
import { editStamp } from '@/lib/games/history'
import { commentStamp } from '@/lib/matches/comments'
import { messageHref } from '@/lib/messages/message'
import { cn } from '@/lib/utils'

/**
 * 댓글 한 줄(원댓글 · 답글 공용 — 묶음은 `PostCommentThread`가 짠다) — 아바타 · 「닉네임(김*수)」 · 「글쓴이」 칩 · 시각 + 본문. `actions` = 줄 오른쪽의 [신고]·[삭제].
 * 남의 이름은 누르면 메뉴(쪽지 보내기 · 차단하기)가 뜬다 — 차단하면 이 댓글만 사라지고 글에는 그대로 남는다.
 * 본문은 사용자가 적은 글이라 `break-keep` + `wrap-anywhere`.
 */
type Props = {
    comment: PostComment
    /** 이 글의 id — 쪽지의 맥락(댓글 쓴 사람이 글쓴이면 초안이 채워진다) */
    postId: string
    byPostAuthor: boolean
    mine: boolean
    /** 답글 — 원댓글 아래 한 번 들여 쓴 줄(세로 여백이 조금 좁다) */
    reply?: boolean
    actions?: ReactNode
}

export function PostCommentRow({ comment, postId, byPostAuthor, mine, reply = false, actions }: Props) {
    const author = comment.author
    return (
        <div id={`comment-${comment.id}`} className={cn('flex scroll-mt-4 items-start gap-2.5 px-4', reply ? 'py-2.5' : 'py-3')}>
            <MemberAvatarLink member={author} size="md" />
            <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                    <MemberName
                        member={author} mine={mine} className={TYPO.body2Strong}
                        messageHref={author?.messageOpen ? messageHref(author.id, { postId }) : null}
                    />
                    {author?.deleted && <DeletedBadge />}
                    {byPostAuthor && <span className={cn(chipClass({ size: 'micro' }), CHIP_NEUTRAL)}>글쓴이</span>}
                    {comment.hidden && <span className={cn(chipClass({ size: 'micro' }), CHIP_NEUTRAL)}>숨김</span>}
                    <time dateTime={comment.createdAt} className={cn(TYPO.caption, 'shrink-0 tabular-nums')}>
                        <span className="md:hidden">{commentStamp(comment.createdAt)}</span>
                        <span className="hidden md:inline">{editStamp(comment.createdAt)}</span>
                    </time>
                    {actions && <span className="ml-auto flex shrink-0 items-center gap-1">{actions}</span>}
                </div>
                <p className={cn(TYPO.body2, 'whitespace-pre-line break-keep wrap-anywhere')}>{comment.body}</p>
            </div>
        </div>
    )
}
