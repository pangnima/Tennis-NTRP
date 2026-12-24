import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'

import { CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { DeletedBadge } from '@/components/common/deleted-badge'
import { MemberAvatarLink, MemberName } from '@/components/common/member-identity'
import { PostCategoryChip } from '@/components/community/post-row'
import { clubHref } from '@/lib/clubs/club'
import type { PostListItem } from '@/lib/community/post'
import { TYPO } from '@/lib/design/tokens'
import { editStamp } from '@/lib/games/history'
import { messageHref } from '@/lib/messages/message'
import { cn } from '@/lib/utils'

/**
 * 글의 머리 — 말머리 칩 · 제목(h1) · 글쓴이 줄(아바타 · 「닉네임(김*수)」 · 시각 · 「수정됨」) + 오른쪽 행동 자리.
 * 남의 이름은 누르면 메뉴(쪽지 보내기 · 차단하기)가 뜨고, 아바타는 그 사람의 통계로 간다. 글쓴이를 차단하면 이 글이 안 보이게 되므로 목록으로 보낸다.
 * 잠긴 비밀글도 여기까지는 보인다. 제목은 사용자가 적은 글이라 `break-keep` + `wrap-anywhere`.
 * 클럽 글(0153)은 말머리 옆에 「클럽 <이름>」 칩이 서고, 글쓴이를 차단하면 그 클럽의 글 탭으로 간다.
 */
export function PostHeadline({ post, actions }: { post: PostListItem; actions?: ReactNode }) {
    const author = post.author
    return (
        <header className="space-y-3 border-b border-border pb-4">
            <div className="flex flex-wrap items-center gap-2">
                <PostCategoryChip category={post.category} inClub={post.club != null} />
                {post.club && <span className={cn(chipClass(), CHIP_NEUTRAL, 'min-w-0')}><span className="truncate">클럽 {post.club.name}</span></span>}
                {post.isSecret && <span className={cn(chipClass(), CHIP_NEUTRAL)}><Lock className="size-3" aria-hidden />비밀글</span>}
                {post.hidden && <span className={cn(chipClass(), CHIP_NEUTRAL)}>운영자가 숨긴 글</span>}
            </div>
            <h1 className={cn(TYPO.h2, 'break-keep wrap-anywhere')}>{post.title}</h1>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div className="flex min-w-0 items-center gap-2">
                    <MemberAvatarLink member={author} size="sm" />
                    <MemberName
                        member={author} mine={post.mine} className={TYPO.body2Strong} afterBlock={post.club ? clubHref(post.club.id, 'posts') : '/community'}
                        messageHref={author?.messageOpen ? messageHref(author.id, { postId: post.id }) : null}
                    />
                    {author?.deleted && <DeletedBadge />}
                    <time dateTime={post.createdAt} className={cn(TYPO.caption, 'shrink-0 tabular-nums')}>{editStamp(post.createdAt)}</time>
                    {post.updatedAt && <span className={cn(TYPO.caption, 'shrink-0')}>수정됨</span>}
                </div>
                {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
            </div>
        </header>
    )
}
