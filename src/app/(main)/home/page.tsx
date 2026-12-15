import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CalendarPlus, PlusCircle } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { chipClass } from '@/components/common/chip-class'
import { DataList } from '@/components/common/data-list'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { RecentPostLinks } from '@/components/community/recent-post-links'
import { GameSessionBlock } from '@/components/games/game-session'
import { HomeCalendar } from '@/components/home/home-calendar'
import { HomeEntryCard } from '@/components/home/home-entry-card'
import { HomeExample } from '@/components/home/home-example'
import { HomePushCard } from '@/components/home/home-push-card'
import { HomeStat } from '@/components/home/home-stat'
import { NtrpLastChange } from '@/components/home/ntrp-last-change'
import { MATCH_HEAD, MatchCard } from '@/components/matches/match-card'
import { getMatchTypeBadgeClass, MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { SURFACE_LABELS } from '@/lib/design/surface'
import { CARD_BASE, CARD_HOVER, TEXT_LINK, TYPO } from '@/lib/design/tokens'
import { todayIsoKst } from '@/lib/format'
import { groupGamesIntoSessions } from '@/lib/games/list'
import { milestoneText, nextMilestone } from '@/lib/games/milestones'
import { toPersonalMatches } from '@/lib/games/perspective'
import { summarizeGames } from '@/lib/games/summary'
import { buildCalendarDays } from '@/lib/matches/calendar'
import { formatCourt } from '@/lib/matches/court'
import { formatHeadcount } from '@/lib/matches/fee'
import { splitHomeMatches } from '@/lib/matches/home'
import { displayMatchTitle } from '@/lib/matches/title'
import { formatMatchWhen } from '@/lib/matches/when'
import { COMMUNITY_PATH, MATCH_NEW_PATH, NAV_LABEL, RECORD_PATH, statsHref } from '@/lib/nav-items'
import { fetchRecentPosts } from '@/lib/queries/community'
import { fetchUserGames } from '@/lib/queries/games'
import { fetchMatchesByIds, fetchMatchHeadcounts, fetchMatchList } from '@/lib/queries/matches'
import { fetchUserById } from '@/lib/queries/users'
import { readPushDevice } from '@/lib/notifications/push-device'
import { replayPersonalRatings } from '@/lib/rating/personal-rating'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { formatNtrp } from '@/lib/rating/display'

/** 섹션 제목 옆 글자 링크 — 글자는 그대로 두고 누름 영역만 위아래로 넓힌다(높이 23px → 약 44px) */
const LINK_HIT = "relative after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-['']"

export const metadata = { title: NAV_LABEL.home }

/**
 * 홈 — 들어오면 **할 수 있는 일**이 먼저 보인다: 게임 기록하기 · 매칭 만들기(같은 무게의 진입 카드 둘). 그 아래 숫자 셋, 「내 일정」 달력, 내 다가오는 매칭, 커뮤니티 최근 글(셋 — 모바일은 하단 탭 넷째가 커뮤니티지만, 홈에서도 바로 들어간다), 최근 경기.
 * **지금 치는 매칭이 있으면 진입 카드 바로 아래에 「현재 진행 중인 매칭」 카드 하나**(12-15 오너 요청 — 그 전에는 「다가오는 내 매칭」에 섞여 있었다).
 * 판정은 `/record`·기록 시트와 같은 함수(`splitHomeMatches` → `pickLiveMatch`)라 화면마다 다른 매칭을 가리키지 않고, 예정 목록에서는 빠져 두 번 보이지 않는다.
 * 진입 카드 바로 아래 **휴대폰 알림 안내 카드**(12-15) — 휴대폰에서 이 기기 알림이 꺼져 있을 때만, 닫을 수 있다(`HomePushCard`).
 * 달력은 이미 받은 두 재료(내 매칭 · 내 게임)로 그린다 — 둘 다 0건이면 그리지 않는다(빈 달력을 먼저 보이지 않는다).
 * 자세한 통계는 「통계」의 일이다(기록이 없는 사람에게 빈 카드 열두 장을 먼저 보이지 않는다).
 * 기록이 0건이면 숫자 셋과 최근 경기 자리에 **예시 조각**(`HomeExample`)을, 10게임 전까지는 숫자 아래 다음 목표 한 줄을 그린다.
 */
export default async function HomePage() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    const [me, games, myMatches, recentPosts, pushDevice] = await Promise.all([
        fetchUserById(user.id), fetchUserGames(user.id), fetchMatchList(user.id, 'mine'), fetchRecentPosts(user.id, 3),
        readPushDevice(user.id),
    ])
    // 최근 경기 = 최근 묶음 셋(같은 자리에서 친 게임은 한 덩어리) — 경기 결과와 같은 컴포넌트
    const recent = games.slice(0, 12)
    const recentIds = [...new Set(recent.flatMap((g) => (g.matchId ? [g.matchId] : [])))]
    const [recentMatches, headcounts] = await Promise.all([fetchMatchesByIds(recentIds), fetchMatchHeadcounts(recentIds)])
    const hosted = new Set([...recentMatches.values()].filter((m) => m.hostId === user.id).map((m) => m.id))
    const sessions = groupGamesIntoSessions(recent, recentMatches, hosted, headcounts).slice(0, 3)
    const summary = summarizeGames(games, user.id)
    const { live, upcoming: upcomingMatches } = splitHomeMatches(myMatches)
    const upcoming = upcomingMatches.slice(0, 3)
    // NTRP(경기로 움직이는 값)는 통계 화면과 같은 식으로 그 자리에서 계산한다 — 캐시(users.personal_ntrp)를 읽으면 두 화면의 숫자가 갈릴 수 있다
    const snapshot = replayPersonalRatings(toPersonalMatches(games, user.id), me?.ntrp ?? null, () => undefined)
    const rating = snapshot.matchesPlayed > 0 ? snapshot.rating : me?.ntrp
    // 마지막 게임이 움직인 만큼 — 「NTRP가 경기로 조정된다」를 홈에서 체감하는 한 줄
    const lastDelta = snapshot.history.at(-1)?.delta
    const milestone = nextMilestone(summary.games)
    const today = todayIsoKst()
    const calendarDays = myMatches.length > 0 || games.length > 0 ? buildCalendarDays(myMatches, games, user.id) : null

    return (
        <PageContainer>
            <PageHeader title={`${me?.name ?? ''}님, 오늘은 어떤 경기를 했나요?`} />

            <div className="grid grid-cols-2 gap-3">
                <HomeEntryCard href={RECORD_PATH} icon={PlusCircle} tone="record" title={NAV_LABEL.record} description="이미 친 경기의 스코어를 적습니다" />
                <HomeEntryCard href={MATCH_NEW_PATH} icon={CalendarPlus} tone="match" title={NAV_LABEL.newMatch} description="일정을 잡고 함께 칠 사람을 모읍니다" />
            </div>

            {/* 지금 치는 매칭 — 있는 동안만, 진입 카드 바로 아래에 한 카드로 강조한다(없으면 섹션도 없다) */}
            {live && (
                <section className="space-y-3">
                    <h2 className={TYPO.h3}>현재 진행 중인 매칭</h2>
                    <div className={cn(CARD_BASE, 'space-y-3 border-spot/60 bg-spot-solid/10 p-4')}>
                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className={cn(chipClass(), getMatchTypeBadgeClass(live.matchType))}>{MATCH_TYPE_LABELS[live.matchType]}</span>
                                <span className={cn(TYPO.body2, 'tabular-nums')}>{formatMatchWhen(live)}</span>
                            </div>
                            <p className={cn(TYPO.bodyStrong, 'break-keep wrap-anywhere')}>{displayMatchTitle(live)}</p>
                            <p className={cn(TYPO.body2Muted, 'truncate')}>
                                {[[formatCourt(live.courtName, live.courtNo), live.surface && SURFACE_LABELS[live.surface]].filter(Boolean).join(' · ') || '장소 미정', formatHeadcount(live.memberCount, live.capacity)].join(' · ')}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <ActionButton href={RECORD_PATH} size="lg" variant="solid" className="min-w-0 flex-1">{NAV_LABEL.record}</ActionButton>
                            <ActionButton href={`/matches/${live.id}`} size="lg" variant="outline">매칭룸</ActionButton>
                        </div>
                    </div>
                </section>
            )}

            {/* 휴대폰 알림(PWA 2단계) — 공개 키가 없는 배포(출시 전 운영)에는 카드가 없다 */}
            {process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && <HomePushCard deviceOn={pushDevice !== null} />}

            {summary.games > 0 && (
                <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-3">
                        <HomeStat label="게임" value={String(summary.games)} />
                        <HomeStat label="승률" value={summary.winRate == null ? '-' : `${summary.winRate}%`} />
                        <HomeStat label="NTRP" value={rating == null ? '-' : formatNtrp(rating, 2)} sub={lastDelta == null ? undefined : <NtrpLastChange delta={lastDelta} />} />
                    </div>
                    {milestone && <p className={cn(TYPO.body2Muted, 'px-1')}>{milestoneText(milestone)}</p>}
                </div>
            )}

            {calendarDays && <HomeCalendar days={calendarDays} today={today} />}

            <section className="space-y-3">
                <div className="flex items-baseline justify-between">
                    <h2 className={TYPO.h3}>다가오는 내 매칭</h2>
                    <Link href="/matches?tab=mine" className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>내 매칭 전체</Link>
                </div>
                {upcoming.length === 0 ? (
                    <Link href="/matches" className={cn(CARD_BASE, CARD_HOVER, TYPO.body2, 'block p-4')}>
                        예정된 매칭이 없습니다. 열려 있는 매칭을 둘러보세요 →
                    </Link>
                ) : (
                    <DataList head={MATCH_HEAD}>
                        {upcoming.map((m) => <MatchCard key={m.id} match={m} showJoined={false} />)}
                    </DataList>
                )}
            </section>

            {summary.games === 0 && <HomeExample today={today} />}

            {recentPosts.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-baseline justify-between">
                        <h2 className={TYPO.h3}>{NAV_LABEL.community} 최근 글</h2>
                        <Link href={COMMUNITY_PATH} className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>{NAV_LABEL.community} 전체</Link>
                    </div>
                    <RecentPostLinks posts={recentPosts} />
                </section>
            )}

            {games.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-baseline justify-between">
                        <h2 className={TYPO.h3}>최근 경기</h2>
                        <span className="flex gap-3">
                            <Link href="/games" className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>{NAV_LABEL.games} 전체</Link>
                            <Link href={statsHref(user.id)} className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>{NAV_LABEL.stats} 보기</Link>
                        </span>
                    </div>
                    <DataList grouped>
                        {sessions.map((s) => <GameSessionBlock key={s.key} session={s} viewerId={user.id} />)}
                    </DataList>
                </section>
            )}
        </PageContainer>
    )
}
