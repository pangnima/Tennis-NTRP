import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { LinkTabs } from '@/components/common/link-tabs'
import { Notice } from '@/components/common/notice'
import { PageContainer } from '@/components/common/page-container'
import { ReportButton } from '@/components/common/report-button'
import { ClubApplicationList } from '@/components/clubs/club-application-list'
import { ClubHeadline } from '@/components/clubs/club-headline'
import { ClubInviteDialog } from '@/components/clubs/club-invite-dialog'
import { ClubJoinButton } from '@/components/clubs/club-join-button'
import { ClubMatches } from '@/components/clubs/club-matches'
import { ClubMemberList } from '@/components/clubs/club-member-list'
import { ClubMemberTools } from '@/components/clubs/club-member-tools'
import { ClubPosts } from '@/components/clubs/club-posts'
import { ClubRanking, ClubRankingFilters } from '@/components/clubs/club-ranking'
import { ClubRecurringBar } from '@/components/clubs/club-recurring-bar'
import { getViewer } from '@/lib/auth/viewer'
import { CLUB_MAX_MEMBERS, CLUB_TABS, clubHref, isClubMember, isClubOfficer, parseClubTab } from '@/lib/clubs/club'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { parseClubRankingKind, parseClubRankingPeriod } from '@/lib/clubs/ranking'
import { findRecurringMatch } from '@/lib/clubs/recurring'
import { parseShown } from '@/lib/community/post'
import { fetchClub, fetchClubApplicants, fetchClubInviteToken, fetchClubMembers, fetchClubMuted, fetchClubRankings, fetchClubRecurring, fetchClubStanding } from '@/lib/queries/clubs'
import { fetchClubPosts } from '@/lib/queries/community'
import { fetchClubMatches } from '@/lib/queries/matches'

export const metadata: Metadata = { title: '클럽' }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; n?: string; kind?: string; period?: string }> }

const NO_POSTS = { notices: [], posts: [], hasMore: false }

/**
 * 클럽 한 곳(0151) — 머리(이름 · 지역 · 회원 수 · 소개 · 버튼) + 그 아래.
 *   · **클럽 회원**: 탭 넷 — **매칭**(기본, 0152 — 맨 위 「정기 모임」 한 줄(0160) + 이 클럽의 매칭을 예정 / 지난으로 + [클럽 매칭 만들기]) ·
 *     **글**(0153 — 클럽 회원만 읽는 글: 최근 공지 고정 + 최근 글부터 + [글쓰기]) ·
 *     **회원**(명단: 클럽장 → 운영진 → 회원. 클럽장 · 운영진에게는 그 위에 「가입 신청」) ·
 *     **랭킹**(0159 — 클럽 회원끼리의 순위: 탭 줄 오른쪽의 토글 둘 「종목」 · 「기간」).
 *     머리의 [초대 링크]는 클럽장 · 운영진에게, 그 옆의 버튼들(클럽 수정 · 알림 끄기 · 클럽 나가기 · 신고)은 `ClubMemberTools`가 그린다.
 *     탭마다 제 것만 읽는다(매칭 탭은 명단을 읽지 않는다 — 회원 수는 클럽 행의 캐시가 말한다)
 *   · **클럽 밖 회원**(공개 클럽): 소개와 [가입 신청] ↔ [신청 취소]뿐 — 명단은 클럽 회원에게만 보인다(RLS)
 * 볼 수 없는 클럽(비공개인데 회원이 아님 · 닫힘 · 주소가 틀림)은 가르지 않고 없는 화면이다.
 */
export default async function ClubPage({ params, searchParams }: Props) {
    if (!CLUBS_OPEN) notFound()
    const user = await getViewer()
    if (!user) redirect('/login')

    const { id } = await params
    const [club, standing] = await Promise.all([fetchClub(id), fetchClubStanding(id, user.id)])
    if (!club) notFound()

    const full = club.memberCount >= CLUB_MAX_MEMBERS
    // [신고](0155) — 이름 · 소개 · 로고가 대상이다. 그것을 적는 클럽장에게는 없고, 이미 숨긴 클럽에도 없다
    const reportable = standing !== 'owner' && !club.hidden
    if (!isClubMember(standing)) {
        const report = reportable && <ReportButton kind="club" targetId={club.id} size="md" />
        return (
            <PageContainer>
                <ClubHeadline club={club} standing={standing} actions={<><ClubJoinButton clubId={club.id} applied={standing === 'applied'} full={full} />{report}</>} />
                <Notice tone="muted" title={standing === 'applied' ? '승인을 기다리고 있습니다' : '명단은 클럽 회원에게만 보입니다'}>
                    {standing === 'applied'
                        ? '클럽장 · 운영진이 승인하면 알림으로 알려 드립니다. 그 전에는 언제든 신청을 취소할 수 있습니다.'
                        : '가입을 신청하면 클럽장 · 운영진이 확인합니다. 승인되면 클럽 회원이 됩니다.'}
                </Notice>
            </PageContainer>
        )
    }

    const officer = isClubOfficer(standing)
    const query = await searchParams
    const tab = parseClubTab(query.tab)
    const onMembers = tab === 'members'
    const shown = parseShown(query.n)
    const kind = parseClubRankingKind(query.kind)
    const period = parseClubRankingPeriod(query.period)
    const [members, applicants, inviteToken, matches, board, rankings, muted, recurring] = await Promise.all([
        onMembers ? fetchClubMembers(club.id, user.id) : Promise.resolve([]),
        onMembers && officer ? fetchClubApplicants(club.id, user.id) : Promise.resolve([]),
        officer ? fetchClubInviteToken(club.id) : Promise.resolve(null),
        tab === 'matches' ? fetchClubMatches(user.id, club.id) : Promise.resolve([]),
        tab === 'posts' ? fetchClubPosts(user.id, club.id, shown) : Promise.resolve(NO_POSTS),
        tab === 'ranking' ? fetchClubRankings(club.id, kind, period) : Promise.resolve([]),
        fetchClubMuted(club.id),
        tab === 'matches' ? fetchClubRecurring(club.id) : Promise.resolve(null),
    ])

    return (
        <PageContainer>
            <ClubHeadline
                club={club} standing={standing}
                actions={
                    <>
                        {officer && <ClubInviteDialog clubId={club.id} token={inviteToken} />}
                        <ClubMemberTools clubId={club.id} role={standing} memberCount={club.memberCount} muted={muted} reportable={reportable} />
                    </>
                }
            />
            <LinkTabs
                ariaLabel="클럽 화면 나누기" activeKey={tab}
                items={CLUB_TABS.map((t) => ({ key: t.key, label: t.label, href: clubHref(club.id, t.key) }))}
                trailing={tab === 'ranking' ? <ClubRankingFilters clubId={club.id} kind={kind} period={period} /> : undefined}
            />
            {onMembers ? (
                <>
                    {officer && <ClubApplicationList clubId={club.id} applicants={applicants} full={full} />}
                    <ClubMemberList clubId={club.id} members={members} viewerId={user.id} standing={standing} />
                </>
            ) : tab === 'posts' ? (
                <ClubPosts clubId={club.id} notices={board.notices} posts={board.posts} hasMore={board.hasMore} shown={shown} />
            ) : tab === 'ranking' ? (
                <ClubRanking rows={rankings} viewerId={user.id} period={period} />
            ) : (
                <>
                    <ClubRecurringBar
                        clubId={club.id} recurring={recurring} canManage={officer}
                        existingMatchId={recurring ? findRecurringMatch(matches, recurring)?.id ?? null : null}
                    />
                    <ClubMatches clubId={club.id} matches={matches} />
                </>
            )}
        </PageContainer>
    )
}
