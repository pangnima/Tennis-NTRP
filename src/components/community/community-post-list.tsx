import type { ReactNode } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { DataList } from '@/components/common/data-list'
import { EmptyState } from '@/components/common/empty-state'
import { POST_HEAD, PostRow } from '@/components/community/post-row'
import { communityHref, type PostCategory } from '@/lib/community/categories'
import { POSTS_PAGE } from '@/lib/community/post'
import { fetchPinnedNotices, fetchPostList } from '@/lib/queries/community'

type Props = {
    viewerId: string
    category: PostCategory | null
    q: string
    shown: number
    /** 빈 상태의 주 행동 — 헤더의 [+ 글쓰기]와 같은 버튼 */
    write: ReactNode
}

/**
 * 커뮤니티의 글 목록 — 목록 조회 두 개(글 · 고정 공지)를 한 물결에 받아 그릴 뿐이다.
 *
 * **제목 · 말머리 탭 · 검색 칸이 먼저 나가고 이 조각이 뒤따른다**(12-17 스트리밍 — `docs/perf/navigation-latency.md`).
 * 예전에는 페이지가 글 목록을 다 기다린 뒤에야 첫 글자를 보냈다 — 탭을 누를 때마다 화면이 통째로 멈춘 것처럼 보였다.
 */
export async function CommunityPostList({ viewerId, category, q, shown, write }: Props) {
    const [{ posts, hasMore }, notices] = await Promise.all([
        fetchPostList(viewerId, { category, q, limit: shown }),
        category || q ? Promise.resolve([]) : fetchPinnedNotices(viewerId),
    ])

    return (
        <>
            {posts.length + notices.length === 0 ? (
                <EmptyState
                    size="md"
                    title={q ? `「${q}」가 들어간 제목이 없습니다` : '아직 글이 없습니다'}
                    description={q ? '다른 말로 찾아보세요' : '첫 글을 올려 보세요'}
                    actions={q ? <ActionButton href={communityHref({ category })} size="md" variant="outline">검색 지우기</ActionButton> : write}
                />
            ) : (
                <DataList head={POST_HEAD} compact table label="글 목록">
                    {notices.map((p) => <PostRow key={p.id} post={p} />)}
                    {posts.map((p) => <PostRow key={p.id} post={p} />)}
                </DataList>
            )}
            {hasMore && (
                <div className="flex justify-center">
                    <ActionButton href={communityHref({ category, q, shown: shown + POSTS_PAGE }, POSTS_PAGE)} scroll={false} size="md" variant="outline">더 보기</ActionButton>
                </div>
            )}
        </>
    )
}

/** 목록이 도착하기 전의 자리 — 탭 아래에 한 줄짜리 줄 몇 개(짧게, `animate-pulse` 한 겹) */
export function CommunityPostListSkeleton() {
    return (
        <div className="animate-pulse overflow-hidden rounded-xl border border-border" aria-hidden>
            {[0, 1, 2, 3, 4].map((row) => (
                <div key={row} className="flex items-center gap-3 border-b border-border-subtle p-4 last:border-b-0">
                    <div className="h-4 w-16 shrink-0 rounded-md bg-muted" />
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="h-4 w-2/5 rounded-md bg-muted" />
                        <div className="h-3 w-3/5 rounded-md bg-muted" />
                    </div>
                </div>
            ))}
        </div>
    )
}
