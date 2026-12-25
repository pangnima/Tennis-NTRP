import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { EmptyState } from '@/components/common/empty-state'
import { FreshOnArrival } from '@/components/common/freshness'
import { GroupTabs } from '@/components/common/hub-tabs'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { ClubRow, type ClubRowBadge } from '@/components/clubs/club-row'
import { ClubSearchForm } from '@/components/clubs/club-search-form'
import { getViewer } from '@/lib/auth/viewer'
import { CLUB_LIST_EMPTY, CLUB_LIST_TABS, CLUB_NEW_PATH, CLUB_ROLE_LABEL, clubListHref, parseClubListTab } from '@/lib/clubs/club'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { parseClubRegion } from '@/lib/clubs/regions'
import { parseQuery } from '@/lib/community/post'
import { LIST_CARD, TYPO } from '@/lib/design/tokens'
import { NAV_LABEL } from '@/lib/nav-items'
import { requestNow } from '@/lib/navigation/request-now'
import { CLUB_FIND_LIMIT, fetchListedClubs, fetchMyClubs } from '@/lib/queries/clubs'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: NAV_LABEL.clubs }

type Props = { searchParams: Promise<{ tab?: string | string[]; q?: string | string[]; region?: string | string[] }> }

const WAITING: ClubRowBadge = { label: '승인 대기', attention: true }

/**
 * 클럽(0151) — 탭 둘: **내 클럽**(가입한 클럽 + 승인을 기다리는 신청) · **클럽 찾기**(공개 클럽을 이름 · 지역으로).
 * 비공개 클럽은 찾기에 없다 — 초대 링크로만 들어간다. 줄을 누르면 그 클럽으로 간다.
 * **모임 허브의 첫 화면**(12-25) — 제목 자리의 탭(`GroupTabs`)으로 친구 · 커뮤니티와 오간다. 하단 탭 「모임」의 착지다.
 */
export default async function ClubsPage({ searchParams }: Props) {
    if (!CLUBS_OPEN) notFound()
    const user = await getViewer()
    if (!user) redirect('/login')

    const params = await searchParams
    const tab = parseClubListTab(params.tab)
    const q = parseQuery(params.q)
    const region = parseClubRegion(params.region)
    const [mine, found] = await Promise.all([fetchMyClubs(user.id), tab === 'find' ? fetchListedClubs({ q, region }) : Promise.resolve([])])
    const roleOf = new Map(mine.joined.map((club) => [club.id, club.role]))
    const waiting = new Set(mine.applied.map((club) => club.id))
    const empty = CLUB_LIST_EMPTY[tab]

    return (
        <PageContainer>
            <FreshOnArrival renderedAt={requestNow()} />
            <PageHeader
                title={NAV_LABEL.clubs} tabs={<GroupTabs active="clubs" />} description="자주 함께 치는 사람들의 모임입니다. 공개 클럽은 가입을 신청하고, 비공개 클럽은 초대 링크로 들어갑니다"
                actions={<ActionButton href={CLUB_NEW_PATH} variant="solid" size="md">+ 클럽 만들기</ActionButton>}
            />
            <LinkTabs
                ariaLabel="클럽 목록 나누기" activeKey={tab}
                items={CLUB_LIST_TABS.map((t) => ({ key: t.key, label: t.key === 'mine' && mine.joined.length > 0 ? `${t.label} ${mine.joined.length}` : t.label, href: clubListHref(t.key) }))}
                trailing={tab === 'find' ? <ClubSearchForm q={q} region={region} /> : undefined}
            />
            {tab === 'mine' ? (
                <>
                    {mine.joined.length === 0 && mine.applied.length === 0 && (
                        <EmptyState title={empty.title} description={empty.description} actions={<ActionButton href={clubListHref('find')} size="md">클럽 찾기</ActionButton>} />
                    )}
                    {mine.joined.length > 0 && (
                        <ul className={LIST_CARD}>
                            {mine.joined.map((club) => <ClubRow key={club.id} club={club} badge={club.role === 'member' ? null : { label: CLUB_ROLE_LABEL[club.role] }} />)}
                        </ul>
                    )}
                    {mine.applied.length > 0 && (
                        <section className="space-y-3">
                            <h2 className={TYPO.h3}>승인 대기 {mine.applied.length}</h2>
                            <ul className={LIST_CARD}>{mine.applied.map((club) => <ClubRow key={club.id} club={club} badge={WAITING} />)}</ul>
                        </section>
                    )}
                </>
            ) : found.length === 0 ? (
                <EmptyState title={empty.title} description={empty.description} />
            ) : (
                <>
                    <ul className={LIST_CARD}>
                        {found.map((club) => {
                            const role = roleOf.get(club.id)
                            return <ClubRow key={club.id} club={club} badge={role ? { label: '가입함' } : waiting.has(club.id) ? WAITING : null} />
                        })}
                    </ul>
                    {found.length >= CLUB_FIND_LIMIT && <p className={cn(TYPO.caption, 'break-keep')}>{CLUB_FIND_LIMIT}곳까지 보입니다. 이름이나 지역으로 좁혀 보세요.</p>}
                </>
            )}
        </PageContainer>
    )
}
