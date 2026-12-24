import { Link } from '@/components/common/app-link'
import { ImageIcon, Lock } from 'lucide-react'

import { CHIP_ATTENTION, CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { ROW_BOX, ROW_COMPACT, ROW_GRID, ROW_PAD } from '@/components/common/data-list'
import { MemberName } from '@/components/common/member-identity'
import { postCategoryLabel } from '@/lib/community/categories'
import type { PostListItem } from '@/lib/community/post'
import { TYPO } from '@/lib/design/tokens'
import { commentStamp } from '@/lib/matches/comments'
import { messageHref } from '@/lib/messages/message'
import { cn } from '@/lib/utils'

/** 표 모드의 열 — 말머리 │ 제목 │ 글쓴이 │ 날짜. 전부 고정 폭 또는 fr(행마다 독립 grid라 auto는 어긋난다) */
export const POST_COLS = '@4xl:grid-cols-[5.5rem_minmax(0,1fr)_11rem_6.5rem]'
export const POST_HEAD = { cols: POST_COLS, labels: ['말머리', '제목', '글쓴이', '날짜'] } as const

/**
 * 1줄 — **말머리 칩과 제목을 한 줄에** 세운다(12-16). 좁은 자리에서는 이 그릇이 `flex`라 칩·제목이 나란히 서고,
 * 넓은 자리에서는 `contents`라 그릇이 사라져 칩과 제목이 표의 1열·2열로 흩어진다(표 모드 회귀 없음).
 */
const LINE_TITLE = '@max-4xl:flex @max-4xl:min-w-0 @max-4xl:items-start @max-4xl:gap-x-2 @4xl:contents'

/** 말머리 칩 — 공지만 눈에 띄게(주의 톤), 나머지는 무채. 클럽 글의 `free`는 「일반」이다(0153) */
export function PostCategoryChip({ category, inClub = false, role }: { category: PostListItem['category']; inClub?: boolean; role?: 'cell' }) {
    return (
        <span role={role} className={cn(chipClass(), 'self-start justify-self-start', category === 'notice' ? CHIP_ATTENTION : CHIP_NEUTRAL)}>
            {postCategoryLabel(category, inClub)}
        </span>
    )
}

/**
 * 글 한 줄 — `DataList` 안에서 그린다. 제목 앞 자물쇠 = 비밀글(제목까지만 보이고 본문은 비밀번호로),
 * 제목 뒤에 사진 아이콘(사진을 붙인 글, 0142) · 댓글 수 · 「매칭」 칩(매칭을 붙인 글) · 「숨김」(운영자가 숨긴 내 글).
 * 글쓴이는 「닉네임(김*수)」 — 서버가 가린 이름이다. 남의 이름은 누르면 메뉴(쪽지 보내기 · 차단하기)가 뜬다.
 * 줄 전체가 글로 가는 누름 영역이되 링크는 제목 하나다(링크 안에 버튼을 넣을 수 없다) — 제목 링크의 `::after`가 줄을 덮고,
 * 이름 버튼만 그 위에 선다(`z-10`). 내 이름·탈퇴한 회원은 글자만이라 눌러도 글로 간다.
 * **좁은 자리에서는 카드가 아니라 한 상자 안의 2줄 목록**(12-16, `DataList compact`) — 1줄에 [말머리] 칩 · 제목(두 줄까지) ·
 * [댓글 수] · 「매칭」/「숨김」, 2줄에 「작성자 · 날짜」를 **오른쪽**(`@max-4xl:justify-end`)에 붙인다(12-15 규칙 유지 — 왼쪽 아래에
 * 서면 제목을 누르려다 이름 버튼에 닿아 이름 메뉴가 열렸다). 표 모드 `@4xl:contents`는 그대로 4열이다.
 */
export function PostRow({ post }: { post: PostListItem }) {
    return (
        <div role="row" className={cn('relative flex flex-col transition-colors hover:bg-muted/50', ROW_GRID, ROW_PAD, ROW_BOX, ROW_COMPACT, POST_COLS)}>
            <div role="presentation" className={LINE_TITLE}>
                <PostCategoryChip category={post.category} inClub={post.club != null} role="cell" />
                {/* 좁은 자리에서는 칩·댓글 수가 제목 아래로 떨어지지 않는다(`flex-nowrap`) — 제목이 두 줄이면 줄 높이만 는다 */}
                <div role="cell" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @max-4xl:flex-1 @max-4xl:flex-nowrap">
                    <Link href={`/community/${post.id}`} className={cn(TYPO.body2Strong, "flex min-w-0 items-center gap-1.5 after:absolute after:inset-0 after:content-['']")}>
                        {post.isSecret && <><Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only">비밀글</span></>}
                        <span className="min-w-0 break-keep wrap-anywhere @max-4xl:line-clamp-2">{post.title}</span>
                        {post.imageCount > 0 && <><ImageIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only">사진 있음</span></>}
                    </Link>
                    {post.commentCount > 0 && (
                        <span className={cn(TYPO.body2Muted, 'shrink-0 tabular-nums')}><span className="sr-only">댓글 </span>[{post.commentCount}]</span>
                    )}
                    {post.matchId && <span className={cn(chipClass({ size: 'micro' }), CHIP_NEUTRAL)}>매칭</span>}
                    {post.hidden && <span className={cn(chipClass({ size: 'micro' }), CHIP_NEUTRAL)}>숨김</span>}
                </div>
            </div>
            <div role="presentation" className="flex min-w-0 items-center gap-x-1.5 @max-4xl:justify-end @4xl:contents">
                <span role="cell" className="contents">
                    <MemberName
                        member={post.author} mine={false} plain={post.mine} className={cn(TYPO.body2, 'z-10 justify-self-start')}
                        messageHref={post.author?.messageOpen ? messageHref(post.author.id, { postId: post.id }) : null}
                    />
                </span>
                <span className={cn(TYPO.body2Muted, 'shrink-0 @4xl:hidden')} aria-hidden>·</span>
                <time role="cell" dateTime={post.createdAt} className={cn(TYPO.body2Muted, 'shrink-0 tabular-nums')}>{commentStamp(post.createdAt)}</time>
            </div>
        </div>
    )
}
