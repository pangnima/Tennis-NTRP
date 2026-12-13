import Link from 'next/link'
import { Lock } from 'lucide-react'

import { CHIP_ATTENTION, CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { ROW_BOX, ROW_GRID, ROW_PAD } from '@/components/common/data-list'
import { POST_CATEGORY_LABEL } from '@/lib/community/categories'
import type { PostListItem } from '@/lib/community/post'
import { TYPO } from '@/lib/design/tokens'
import { commentStamp } from '@/lib/matches/comments'
import { cn } from '@/lib/utils'

/** 표 모드의 열 — 말머리 │ 제목 │ 글쓴이 │ 날짜. 전부 고정 폭 또는 fr(행마다 독립 grid라 auto는 어긋난다) */
export const POST_COLS = '@4xl:grid-cols-[5.5rem_minmax(0,1fr)_11rem_6.5rem]'
export const POST_HEAD = { cols: POST_COLS, labels: ['말머리', '제목', '글쓴이', '날짜'] } as const

const CARD_ONLY = '@max-4xl:rounded-lg @max-4xl:border @max-4xl:border-border @max-4xl:bg-card @max-4xl:p-4'

/** 말머리 칩 — 공지만 눈에 띄게(주의 톤), 나머지는 무채 */
export function PostCategoryChip({ category }: { category: PostListItem['category'] }) {
    return <span className={cn(chipClass(), 'self-start justify-self-start', category === 'notice' ? CHIP_ATTENTION : CHIP_NEUTRAL)}>{POST_CATEGORY_LABEL[category]}</span>
}

/**
 * 글 한 줄 — `DataList` 안에서 그린다. 제목 앞 자물쇠 = 비밀글(제목까지만 보이고 본문은 비밀번호로),
 * 제목 뒤에 댓글 수 · 「매칭」 칩(매칭을 붙인 글) · 「숨김」(운영자가 숨긴 내 글).
 * 글쓴이는 「닉네임(김*수)」 — 서버가 가린 이름이다.
 */
export function PostRow({ post }: { post: PostListItem }) {
    return (
        <Link
            href={`/community/${post.id}`}
            className={cn('flex flex-col gap-2 transition-colors hover:bg-muted/50', CARD_ONLY, ROW_GRID, ROW_PAD, ROW_BOX, POST_COLS)}
        >
            <PostCategoryChip category={post.category} />
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className={cn(TYPO.body2Strong, 'flex min-w-0 items-center gap-1.5')}>
                    {post.isSecret && <><Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only">비밀글</span></>}
                    <span className="min-w-0 break-keep wrap-anywhere">{post.title}</span>
                </span>
                {post.commentCount > 0 && (
                    <span className={cn(TYPO.body2Muted, 'shrink-0 tabular-nums')}><span className="sr-only">댓글 </span>[{post.commentCount}]</span>
                )}
                {post.matchId && <span className={cn(chipClass({ size: 'micro' }), CHIP_NEUTRAL)}>매칭</span>}
                {post.hidden && <span className={cn(chipClass({ size: 'micro' }), CHIP_NEUTRAL)}>숨김</span>}
            </div>
            <div className="flex min-w-0 items-center gap-x-1.5 @4xl:contents">
                <span className={cn(TYPO.body2, 'min-w-0 truncate')}>{post.author?.label ?? '알 수 없음'}</span>
                <span className={cn(TYPO.body2Muted, 'shrink-0 @4xl:hidden')} aria-hidden>·</span>
                <time dateTime={post.createdAt} className={cn(TYPO.body2Muted, 'shrink-0 tabular-nums')}>{commentStamp(post.createdAt)}</time>
            </div>
        </Link>
    )
}
