import { ActionButton } from '@/components/common/action-button'
import { DataList } from '@/components/common/data-list'
import { EmptyState } from '@/components/common/empty-state'
import { POST_HEAD, PostRow } from '@/components/community/post-row'
import { CLUB_POSTS_EMPTY, clubPostNewHref, clubPostsHref } from '@/lib/clubs/club'
import { POSTS_PAGE, type PostListItem } from '@/lib/community/post'
import { TYPO } from '@/lib/design/tokens'

type Props = {
    clubId: string
    /** 맨 위에 고정하는 최근 공지 */
    notices: PostListItem[]
    /** 그 아래 — 최근 글부터(고정한 공지는 빠져 있다) */
    posts: PostListItem[]
    hasMore: boolean
    /** 지금 보이는 글 수(`?n=`) — [더 보기]가 한 쪽씩 늘린다 */
    shown: number
}

/**
 * 클럽의 글 탭(0153) — 클럽 회원만 읽는 글. 맨 위에 최근 공지를 고정하고 그 아래 최근 글부터, 커뮤니티 게시판과 같은 줄(`PostRow`)로 그린다.
 * 글은 제자리(`/community/[id]`)에 산다 — 여기는 모아 보는 창이고, 줄을 누르면 글 화면으로 간다(댓글 · 답글 · 사진 · 신고가 그대로 쓰인다).
 * [글쓰기]는 클럽 회원 누구나 — 글쓰기 폼이 말머리를 「일반 │ 공지」로 바꿔 연다(공지는 클럽장 · 운영진만).
 */
export function ClubPosts({ clubId, notices, posts, hasMore, shown }: Props) {
    if (notices.length + posts.length === 0) {
        return (
            <EmptyState
                size="md" title={CLUB_POSTS_EMPTY.title} description={CLUB_POSTS_EMPTY.description}
                actions={<ActionButton href={clubPostNewHref(clubId)} variant="solid" size="md">+ 글쓰기</ActionButton>}
            />
        )
    }
    return (
        <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h2 className={TYPO.h3}>클럽 글</h2>
                <ActionButton href={clubPostNewHref(clubId)} variant="solid" size="sm">+ 글쓰기</ActionButton>
            </div>
            <DataList head={POST_HEAD} compact table label="클럽 글 목록">
                {notices.map((p) => <PostRow key={p.id} post={p} />)}
                {posts.map((p) => <PostRow key={p.id} post={p} />)}
            </DataList>
            {hasMore && (
                <div className="flex justify-center">
                    <ActionButton href={clubPostsHref(clubId, shown + POSTS_PAGE, POSTS_PAGE)} scroll={false} size="md" variant="outline">더 보기</ActionButton>
                </div>
            )}
        </section>
    )
}
