import { Suspense } from 'react'
import { redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { FreshOnArrival } from '@/components/common/freshness'
import { GroupTabs } from '@/components/common/hub-tabs'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { CommunityPostList, CommunityPostListSkeleton } from '@/components/community/community-post-list'
import { PostSearchForm } from '@/components/community/post-search-form'
import { categoryTabs, parseCategory } from '@/lib/community/categories'
import { parseQuery, parseShown } from '@/lib/community/post'
import { NAV_LABEL } from '@/lib/nav-items'
import { requestNow } from '@/lib/navigation/request-now'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: NAV_LABEL.community }

type Props = { searchParams: Promise<{ cat?: string; q?: string; n?: string }> }

/**
 * 커뮤니티 — 회원 누구나 쓰고 회원만 읽는 게시판. **최근 글부터** 한 목록.
 *   · 탭 = 말머리(전체 · 자유 · 대타 · 모집 · 건의 · 공지), 오른쪽에 제목 검색(`?q=`)
 *   · 「전체」는 맨 위에 최근 공지 3건을 고정하고 그 아래에 공지가 아닌 글을 잇는다(검색 중에는 고정하지 않는다)
 *   · [더 보기]가 20건씩 늘린다(`?n=`)
 *
 * **셸이 먼저, 목록이 뒤**(12-17 스트리밍 — `docs/perf/navigation-latency.md`): 제목 · 말머리 탭 · 검색 칸은
 * 조회 없이 그려지므로 먼저 나가고, 글 목록(`CommunityPostList`)만 `<Suspense>` 스켈레톤 뒤에서 채워진다.
 */
export default async function CommunityPage({ searchParams }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const params = await searchParams
    const category = parseCategory(params.cat)
    const q = parseQuery(params.q)
    const shown = parseShown(params.n)
    const write = <ActionButton href="/community/new" variant="solid" size="md">+ 글쓰기</ActionButton>

    return (
        <PageContainer>
            {/* 받아 둔 화면이면 보인 뒤에 뒤에서 다시 받는다(12-23 — `lib/navigation/freshness.ts`) */}
            <FreshOnArrival renderedAt={requestNow()} />
            <PageHeader title={NAV_LABEL.community} tabs={<GroupTabs active="community" />} description="대타를 구하고, 함께 칠 사람을 모으고, 바라는 점을 적는 곳입니다" actions={write} />
            <LinkTabs
                items={categoryTabs(q)} activeKey={category ?? 'all'} ariaLabel="말머리"
                trailing={<PostSearchForm category={category} q={q} />}
            />
            {/* 탭마다 목록이 바뀐다 — 키를 주소에 묶어 이전 탭의 목록이 한 프레임 비치지 않게 한다 */}
            <Suspense key={`${category ?? 'all'}|${q}|${shown}`} fallback={<CommunityPostListSkeleton />}>
                <CommunityPostList viewerId={user.id} category={category} q={q} shown={shown} write={write} />
            </Suspense>
        </PageContainer>
    )
}
