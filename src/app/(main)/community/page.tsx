import { redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { DataList } from '@/components/common/data-list'
import { EmptyState } from '@/components/common/empty-state'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { POST_HEAD, PostRow } from '@/components/community/post-row'
import { PostSearchForm } from '@/components/community/post-search-form'
import { categoryTabs, communityHref, parseCategory } from '@/lib/community/categories'
import { parseQuery, parseShown, POSTS_PAGE } from '@/lib/community/post'
import { NAV_LABEL } from '@/lib/nav-items'
import { fetchPinnedNotices, fetchPostList } from '@/lib/queries/community'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: NAV_LABEL.community }

type Props = { searchParams: Promise<{ cat?: string; q?: string; n?: string }> }

/**
 * 커뮤니티 — 회원 누구나 쓰고 회원만 읽는 게시판. **최근 글부터** 한 목록.
 *   · 탭 = 말머리(전체 · 자유 · 대타 · 모집 · 건의 · 공지), 오른쪽에 제목 검색(`?q=`)
 *   · 「전체」는 맨 위에 최근 공지 3건을 고정하고 그 아래에 공지가 아닌 글을 잇는다(검색 중에는 고정하지 않는다)
 *   · [더 보기]가 20건씩 늘린다(`?n=`)
 */
export default async function CommunityPage({ searchParams }: Props) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    const params = await searchParams
    const category = parseCategory(params.cat)
    const q = parseQuery(params.q)
    const shown = parseShown(params.n)
    const [{ posts, hasMore }, notices] = await Promise.all([
        fetchPostList(user.id, { category, q, limit: shown }),
        category || q ? Promise.resolve([]) : fetchPinnedNotices(user.id),
    ])
    const write = <ActionButton href="/community/new" variant="solid" size="md">+ 글쓰기</ActionButton>

    return (
        <PageContainer>
            <PageHeader title={NAV_LABEL.community} description="대타를 구하고, 함께 칠 사람을 모으고, 바라는 점을 적는 곳입니다" actions={write} />
            <LinkTabs
                items={categoryTabs(q)} activeKey={category ?? 'all'} ariaLabel="말머리"
                trailing={<PostSearchForm category={category} q={q} />}
            />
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
        </PageContainer>
    )
}
