import { Link } from '@/components/common/app-link'
import { Lock } from 'lucide-react'

import { CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { POST_CATEGORY_LABEL } from '@/lib/community/categories'
import type { PostListItem } from '@/lib/community/post'
import { LIST_CARD, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 홈의 「커뮤니티 최근 글」 — 목록 카드 세 장 대신 **한 카드 안의 1줄 링크 셋**(12-15 오너 요청).
 *
 * 줄은 **[말머리] · 제목(한 줄 말줄임) · [댓글 수]** 뿐이다. 글쓴이·날짜·이름 메뉴(쪽지·차단)는 홈에서 쓰지 않는다 —
 * 모바일 홈이 카드 세 장(약 360px)만큼 길어지던 것을 세 줄(약 130px)로 줄이는 것이 이 자리의 목적이다.
 * 그래서 이 줄에는 **누를 것이 하나**(글 링크)뿐이다: 목록의 `PostRow`처럼 이름 메뉴를 얹지 않아, 링크 위에 다른 누름 대상이 겹치지 않는다.
 * 말머리·댓글 수는 줄마다 같은 x에 서도록 폭을 고정한다(칸이 어긋나면 목록으로 읽히지 않는다).
 * 운영자가 숨긴 **내 글**은 목록(`PostRow`)과 같은 「숨김」 칩이 붙는다 — 숨긴 글은 쓴 사람에게만 보이므로, 왜 남에게 안 보이는지 여기서도 말한다.
 */
export function RecentPostLinks({ posts }: { posts: PostListItem[] }) {
    return (
        <div className={cn(LIST_CARD, 'overflow-hidden')}>
            {posts.map((post) => (
                <Link
                    key={post.id}
                    href={`/community/${post.id}`}
                    className="flex min-h-11 items-center gap-2 px-4 py-2.5 transition-colors hover:bg-muted/50"
                >
                    <span className={cn(TYPO.caption, 'w-14 shrink-0 truncate')}>{POST_CATEGORY_LABEL[post.category]}</span>
                    {post.isSecret && (
                        <>
                            <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                            <span className="sr-only">비밀글</span>
                        </>
                    )}
                    <span className={cn(TYPO.body2, 'min-w-0 flex-1 truncate')}>{post.title}</span>
                    {post.hidden && <span className={cn(chipClass({ size: 'micro' }), CHIP_NEUTRAL, 'shrink-0')}>숨김</span>}
                    {post.commentCount > 0 && (
                        <span className={cn(TYPO.caption, 'shrink-0 tabular-nums')}><span className="sr-only">댓글 </span>[{post.commentCount}]</span>
                    )}
                </Link>
            ))}
        </div>
    )
}
