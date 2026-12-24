import { notFound, redirect } from 'next/navigation'

import { Link } from '@/components/common/app-link'
import { FreshOnArrival } from '@/components/common/freshness'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { MemberProfileHeader } from '@/components/profile/member-profile-header'
import { PersonalAnalyticsSection } from '@/components/profile/personal-analytics-section'
import { ProfilePeerActions } from '@/components/profile/profile-peer-actions'
import type { ProfileSummary } from '@/components/profile/profile-summary-row'
import { WeakPasswordNotice } from '@/components/profile/weak-password-notice'
import { StatsQuadGrid } from '@/components/stats/stats-quad-grid'
import { aggregateRecentForm } from '@/lib/analytics/form'
import type { QuadStats } from '@/lib/analytics/match-type'
import { WEAK_PASSWORD_NOTICE } from '@/lib/auth/password-policy'
import { LINK_HIT, TEXT_LINK, TYPO } from '@/lib/design/tokens'
import { milestoneText, nextMilestone } from '@/lib/games/milestones'
import { NAV_LABEL, statsHref } from '@/lib/nav-items'
import { requestNow } from '@/lib/navigation/request-now'
import { memberLabel } from '@/lib/profile/mask-name'
import { fetchAnalyticsBundle } from '@/lib/queries/analytics'
import { fetchIsBlockedByMe } from '@/lib/queries/blocks'
import { fetchFriendState } from '@/lib/queries/friends'
import { fetchUserById } from '@/lib/queries/users'
import { replayPersonalRatings } from '@/lib/rating/personal-rating'
import { weeklyHref } from '@/lib/reports/weekly'
import { combineWinLoss, EMPTY_WIN_LOSS } from '@/lib/stats'
import { getViewer } from '@/lib/auth/viewer'
import { cn } from '@/lib/utils'
import type { MatchType } from '@/types'

export const metadata = { title: NAV_LABEL.stats }

type Props = {
    params: Promise<{ userId: string }>
    searchParams: Promise<{ notice?: string }>
}

// 헤더 요약: 승률 링 + 보조 행. 주력 종목 = 경기 수 최다 종류.
function deriveSummary(stats: QuadStats): ProfileSummary {
    const overall = combineWinLoss(stats.singles, stats.menDoubles, stats.womenDoubles, stats.mixedDoubles)
    const counts: Array<[MatchType, number]> = [
        ['singles', stats.singles.total],
        ['men_doubles', stats.menDoubles.total],
        ['women_doubles', stats.womenDoubles.total],
        ['mixed_doubles', stats.mixedDoubles.total],
    ]
    const top = counts.reduce((a, b) => (b[1] > a[1] ? b : a))
    return {
        winRate: overall.winRate,
        wins: overall.wins,
        losses: overall.losses,
        draws: overall.draws,
        topMatchType: top[1] > 0 ? top[0] : undefined,
    }
}

/**
 * 통계 — 본인이면 「통계」 메뉴의 착지(탭 [내 통계 / 랭킹]), 타인이면 공개 요약.
 * 재료는 그 사람이 뛴 게임 전부(get_user_games → toPersonalMatches)이고, 통계 비공개·탈퇴는 RPC가 빈 배열을 준다.
 */
export default async function MemberProfilePage({ params, searchParams }: Props) {
    const authUser = await getViewer()
    if (!authUser) redirect('/login')

    const [{ userId }, { notice }] = await Promise.all([params, searchParams])
    // ① 회원 행 · 전적 번들 · 내가 건 차단을 한꺼번에(12-17 4단계 — 예전에는 행 → 번들 → 차단이 차례로 이어졌다).
    //    통계 비공개·탈퇴는 번들이 스스로 빈 배열을 준다(`get_user_games`의 판정) — 먼저 받아 두어도 새는 값은 없다.
    const [found, bundle, blocked, friendState] = await Promise.all([
        fetchUserById(userId),
        fetchAnalyticsBundle(userId, authUser.id),
        fetchIsBlockedByMe(userId),
        fetchFriendState(authUser.id, userId),
    ])
    if (!found) notFound()
    // 화면의 이름(12-15 밤) — 남은 「닉네임(김*수)」, 나는 「닉네임(홍길동)」. 실명은 머리·통계 카드로 가지 않는다
    const target = { ...found, name: memberLabel({ name: found.name, nickname: found.nickname, deleted: !!found.deletedAt }, { self: found.id === authUser.id }) }

    const isSelf = authUser.id === userId
    // 남의 프로필의 친구 버튼(0144)·[쪽지]·[차단] — 내가 한 차단만 안다(상대가 나를 차단했는지는 보내 봐야 안다)
    const peerActions = isSelf || target.deletedAt
        ? undefined
        : <ProfilePeerActions userId={target.id} name={target.nickname || target.name} blocked={blocked} messageOpen={target.messageOpen} friendState={friendState} friendOpen={target.friendOpen} />

    // 탈퇴한 회원의 URL — 익명화된 행이라 통계도 메타도 없다. 헤더만 배지와 함께 그린다
    if (target.deletedAt) {
        return (
            <PageContainer>
                <MemberProfileHeader user={target} />
                <p className="text-body2 text-foreground">탈퇴한 회원입니다.</p>
            </PageContainer>
        )
    }

    if (!isSelf && target.statsHidden) {
        return (
            <PageContainer>
                <MemberProfileHeader user={target} actions={peerActions} />
                <StatsQuadGrid
                    gender={target.gender}
                    singles={EMPTY_WIN_LOSS}
                    menDoubles={EMPTY_WIN_LOSS}
                    womenDoubles={EMPTY_WIN_LOSS}
                    mixedDoubles={EMPTY_WIN_LOSS}
                    privacy="locked"
                />
            </PageContainer>
        )
    }

    const form = aggregateRecentForm(bundle)
    const snapshot = replayPersonalRatings(bundle.personalMatches, target.ntrp ?? null, (id) => bundle.userMap.get(id)?.ntrp)
    const personalRating = snapshot.matchesPlayed > 0
        ? { rating: snapshot.rating, rung: snapshot.rung, provisional: snapshot.provisional, matchesPlayed: snapshot.matchesPlayed }
        : undefined
    const milestone = snapshot.matchesPlayed > 0 ? nextMilestone(snapshot.matchesPlayed) : null

    return (
        <PageContainer>
            {/* 받아 둔 화면이면 보인 뒤에 뒤에서 다시 받는다(12-23 — `lib/navigation/freshness.ts`) */}
            <FreshOnArrival renderedAt={requestNow()} />
            {isSelf && (
                <LinkTabs
                    ariaLabel="통계 범위"
                    activeKey="stats"
                    items={[
                        { key: 'stats', label: `내 ${NAV_LABEL.stats}`, href: statsHref(userId) },
                        { key: 'ranking', label: NAV_LABEL.ranking, href: '/ranking' },
                    ]}
                    // 주간 리포트의 입구(12-23) — 휴대폰 알림을 끈 회원은 월요일 알림을 받지 않는다. 메뉴는 늘리지 않는다
                    trailing={<Link href={weeklyHref()} className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>지난주 리포트</Link>}
                />
            )}
            <div className="space-y-2">
                {isSelf && <p className={TYPO.eyebrow}>{NAV_LABEL.stats}</p>}
                <MemberProfileHeader
                    user={target}
                    summary={deriveSummary(bundle.stats)}
                    recentForm={isSelf ? form : undefined}
                    personalRating={personalRating}
                    self={isSelf}
                    milestone={isSelf && milestone ? milestoneText(milestone) : undefined}
                    actions={peerActions}
                />
            </div>
            {isSelf && notice === WEAK_PASSWORD_NOTICE && <WeakPasswordNotice />}
            <PersonalAnalyticsSection bundle={bundle} me={target} viewer={isSelf ? undefined : 'public'} />
        </PageContainer>
    )
}
