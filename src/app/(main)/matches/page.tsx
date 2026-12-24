import { redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { DataList } from '@/components/common/data-list'
import { EmptyState } from '@/components/common/empty-state'
import { FreshOnArrival } from '@/components/common/freshness'
import { LinkSegments } from '@/components/common/link-segments'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { MATCH_HEAD, MatchCard } from '@/components/matches/match-card'
import { TYPO } from '@/lib/design/tokens'
import { sortByFit } from '@/lib/matches/fit'
import { splitMatchesByEnd } from '@/lib/matches/when'
import { NAV_LABEL } from '@/lib/nav-items'
import { requestNow } from '@/lib/navigation/request-now'
import { fetchFitProfile, fetchMatchFits } from '@/lib/queries/fit'
import { fetchFriendIds } from '@/lib/queries/friends'
import { fetchMatchList, type MatchListItem } from '@/lib/queries/matches'
import { getViewer } from '@/lib/auth/viewer'
import { cn } from '@/lib/utils'

export const metadata = { title: NAV_LABEL.matches }

type Props = { searchParams: Promise<{ tab?: string; sort?: string }> }

const TABS = [
    { key: 'all', label: '전체', href: '/matches' },
    { key: 'mine', label: '내 매칭', href: '/matches?tab=mine' },
]
/** [전체]의 순서 — 주소가 상태다(`?sort=fit`). 최근 90일에 친 게임이 없는 회원에게는 맞출 재료가 없어 토글을 그리지 않는다 */
const SORTS = [
    { key: 'soon', label: '임박순', href: '/matches' },
    { key: 'fit', label: '적합순', href: '/matches?sort=fit' },
]

/**
 * 매칭 리스트 — **임박한 일정부터**.
 *   · [전체]: 일정이 끝나지 않은 매칭만, 제목 없는 한 목록(고르러 오는 곳이라 끝난 매칭은 사라진다 — 모집 마감된 매칭도 끝날 때까지 칩을 달고 보인다).
 *     **내가 새로 들어갈 수 있는 공개 매칭이 내 실력 · 시간 · 코트와 둘 이상 맞으면 까닭 칩**(「실력·시간 맞음」, 12-23 — `lib/matches/fit.ts`),
 *     탭 줄 오른쪽 [임박순 | 적합순]. 조회는 두 물결 — 목록 + 내 프로필 → 후보들의 참가자 NTRP 한 번
 *   · [내 매칭]: **섹션 둘**(12-10) — 「예정된 매칭」(임박순) / 「지난 매칭」(최근순, 기준은 종료 시각). 표를 따로 그려 확실히 가른다 —
 *     경기 뒤 게임 기록과 최종 확정이 남아 있어 지난 매칭도 흐리게 하지 않는다(읽어야 하는 값이다). 지난 것이 없으면 그 섹션은 없다.
 */
export default async function MatchesPage({ searchParams }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const { tab, sort } = await searchParams
    const mine = tab === 'mine'
    const [list, profile, friendIds] = await Promise.all([
        fetchMatchList(user.id, mine ? 'mine' : 'all'), mine ? null : fetchFitProfile(user.id), mine ? new Set<string>() : fetchFriendIds(user.id),
    ])
    const { upcoming: soon, past: allPast } = splitMatchesByEnd(list)
    const fits = await fetchMatchFits(profile, soon, friendIds)
    // 적합순은 맞출 재료가 있을 때만 — 최근에 친 게임이 있거나 친구가 있다(0144 — 친구가 연 매칭이 앞에 선다)
    const canSortByFit = !!profile || friendIds.size > 0
    const byFit = canSortByFit && sort === 'fit'
    const upcoming = byFit ? sortByFit(soon, fits) : soon
    const past = mine ? allPast : []
    const create = <ActionButton href="/matches/new" variant="solid" size="md">+ 매칭 만들기</ActionButton>

    return (
        <PageContainer>
            {/* 받아 둔 화면이면 보인 뒤에 뒤에서 다시 받는다(12-23 — `lib/navigation/freshness.ts`) */}
            <FreshOnArrival renderedAt={requestNow()} />
            <PageHeader
                title={NAV_LABEL.matches}
                description="함께 칠 사람을 모으는 곳입니다. 참가한 뒤 그 안에서 게임을 기록합니다"
                actions={create}
            />
            <LinkTabs
                items={TABS} activeKey={mine ? 'mine' : 'all'} ariaLabel="매칭 범위"
                trailing={canSortByFit && <LinkSegments items={SORTS} activeKey={byFit ? 'fit' : 'soon'} ariaLabel="매칭 순서" />}
            />
            {upcoming.length + past.length === 0 ? (
                <EmptyState
                    size="md"
                    title={mine ? '참가한 매칭이 없습니다' : '예정된 매칭이 없습니다'}
                    description="직접 매칭을 만들어 사람을 불러 보세요"
                    actions={create}
                />
            ) : !mine ? (
                <DataList head={MATCH_HEAD} compact table label="매칭 목록">
                    {upcoming.map((m) => <MatchCard key={m.id} match={m} fit={fits.get(m.id)} />)}
                </DataList>
            ) : (
                <div className="space-y-8">
                    <MatchListSection title="예정된 매칭" matches={upcoming} empty="예정된 매칭이 없습니다" />
                    {past.length > 0 && <MatchListSection title="지난 매칭" matches={past} />}
                </div>
            )}
        </PageContainer>
    )
}

/** [내 매칭]의 한 섹션 — 제목 「예정된 매칭 3건」 + 제 표. 비었으면 표 대신 한 줄 */
function MatchListSection({ title, matches, empty }: { title: string; matches: MatchListItem[]; empty?: string }) {
    return (
        <section className="space-y-3">
            <h2 className={cn(TYPO.h3, 'flex items-baseline gap-2')}>
                {title}
                <span className={cn(TYPO.caption, 'tabular-nums')}>{matches.length}건</span>
            </h2>
            {matches.length === 0
                ? <p className={TYPO.caption}>{empty}</p>
                : (
                    <DataList head={MATCH_HEAD} compact table label="매칭 목록">
                        {matches.map((m) => <MatchCard key={m.id} match={m} showJoined={false} />)}
                    </DataList>
                )}
        </section>
    )
}
