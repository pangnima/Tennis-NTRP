import { Link } from '@/components/common/app-link'

import { DataList } from '@/components/common/data-list'
import { RecentPostLinks } from '@/components/community/recent-post-links'
import { GameSessionBlock } from '@/components/games/game-session'
import { HomeCalendar } from '@/components/home/home-calendar'
import { HomeEntryCards } from '@/components/home/home-entry-cards'
import { HomeExample } from '@/components/home/home-example'
import { HomeFitMatches } from '@/components/home/home-fit-matches'
import { HomeLiveMatchCard } from '@/components/home/home-live-match-card'
import { HomeNextSteps } from '@/components/home/home-next-steps'
import { HomePushCard } from '@/components/home/home-push-card'
import { HomeNumbers } from '@/components/home/home-numbers'
import { MATCH_HEAD, MatchCard } from '@/components/matches/match-card'
import { CARD_BASE, CARD_HOVER, LINK_HIT, TEXT_LINK, TYPO } from '@/lib/design/tokens'
import { todayIsoKst } from '@/lib/format'
import { groupGamesIntoSessions, sessionKey } from '@/lib/games/list'
import { toPersonalMatches } from '@/lib/games/perspective'
import { summarizeGames } from '@/lib/games/summary'
import { buildCalendarDays } from '@/lib/matches/calendar'
import { buildFitProfile, isFit } from '@/lib/matches/fit'
import { splitHomeMatches } from '@/lib/matches/home'
import { COMMUNITY_PATH, NAV_LABEL, statsHref } from '@/lib/nav-items'
import { readPushDevice } from '@/lib/notifications/push-device'
import { fetchRecentPosts } from '@/lib/queries/community'
import { fetchRackets, toUsageGames } from '@/lib/queries/rackets'
import { buildRacketViews, primaryView } from '@/lib/rackets/view'
import { fetchMatchFits, fitNtrp } from '@/lib/queries/fit'
import { fetchMyClubIds } from '@/lib/queries/clubs'
import { fetchFriendIds } from '@/lib/queries/friends'
import { fetchUserGames } from '@/lib/queries/games'
import { fetchMatchesByIds, fetchMatchHeadcounts, fetchMatchList } from '@/lib/queries/matches'
import { fetchViewerProfile } from '@/lib/queries/users'
import { replayPersonalRatings } from '@/lib/rating/personal-rating'
import { cn } from '@/lib/utils'

/**
 * 홈의 본문 — 인사 아래 전부. 순서(12-25): 지금 치는 매칭 · 다가오는 내 매칭(있을 때만 위) · 진입 카드 둘 · 휴대폰 알림 안내 · 숫자 셋과 그 아래 스트링 줄(주력 라켓이 있으면 늘, 0143) · (예정 매칭이 없으면 「둘러보기」 한 줄) · 달력 · 맞는 매칭 · 커뮤니티 최근 글 · 최근 경기.
 *
 * **페이지가 기다리지 않는다**(12-17 4단계 — `docs/perf/navigation-latency.md`): `home/page.tsx`는 인사말에 쓰는
 * 이름 한 행만 받고 이 조각을 `<Suspense>`로 넘긴다. 예전에는 첫 글자를 보내기 전에 게임 전부 · 내 매칭 · 최근 글 ·
 * 이 기기 알림을 다 기다렸다(순차 왕복 다섯). 지금은 제목과 진입 카드(스켈레톤이 진짜를 그린다)가 먼저 나가고 이 조각이 도착하는 대로 채운다.
 *
 * 조회 셋(예전엔 다섯): ① 내 프로필(셸과 같은 함수 — 요청당 한 번) · 게임 · 내 매칭 · **열려 있는 매칭 전체** · 최근 글 · 이 기기 알림을 한 물결에
 * ② 게임 이름표와 매칭 목록 ③ 최근 게임이 붙은 매칭(제목·인원) + **맞는 매칭 후보의 참가자 NTRP**(12-23 — 같은 물결에 얹는다).
 * 「나에게 맞는 매칭」의 내 프로필은 ①의 전적으로 그 자리에서 만든다(따로 조회하지 않는다). 목록 둘은 내 참가 · 신청 조회를 함께 쓴다.
 */
export async function HomeBody({ userId }: { userId: string }) {
    const [me, games, myMatches, openMatches, recentPosts, pushDevice, { rackets, logs }, friendIds, clubIds] = await Promise.all([
        fetchViewerProfile(userId), fetchUserGames(userId, userId), fetchMatchList(userId, 'mine'), fetchMatchList(userId, 'all'),
        fetchRecentPosts(userId, 3), readPushDevice(userId), fetchRackets(), fetchFriendIds(userId), fetchMyClubIds(userId),
    ])
    const today = todayIsoKst()
    // 주력 라켓의 줄 상태(0143) — 게임은 이미 받았다. 임박 · 권장일 때만 한 줄이 선다
    const stringView = primaryView(buildRacketViews(rackets, toUsageGames(games), logs, today))
    // 최근 경기 = 최근 묶음 셋(같은 자리에서 친 게임은 한 덩어리) — 경기 결과와 같은 컴포넌트
    // 묶음 셋을 **통째로** 고른다(12-24) — 게임을 12개로 먼저 자르면 5 · 5 · 5게임을 친 사람의 셋째 묶음이 「2게임」으로 잘려 전적이 틀렸다
    const recentKeys = new Set([...new Set(games.map(sessionKey))].slice(0, 3))
    const recent = games.filter((g) => recentKeys.has(sessionKey(g)))
    const recentIds = [...new Set(recent.flatMap((g) => (g.matchId ? [g.matchId] : [])))]
    const [recentMatches, headcounts, fits] = await Promise.all([
        fetchMatchesByIds(recentIds), fetchMatchHeadcounts(recentIds),
        fetchMatchFits(buildFitProfile(games, fitNtrp(me), today), openMatches, { friendIds, clubIds }),
    ])
    const hosted = new Set([...recentMatches.values()].filter((m) => m.hostId === userId).map((m) => m.id))
    const sessions = groupGamesIntoSessions(recent, recentMatches, hosted, headcounts).slice(0, 3)
    const summary = summarizeGames(games, userId)
    const { live, upcoming: upcomingMatches } = splitHomeMatches(myMatches)
    const upcoming = upcomingMatches.slice(0, 3)
    // NTRP(경기로 움직이는 값)는 통계 화면과 같은 식으로 그 자리에서 계산한다 — 캐시(users.personal_ntrp)를 읽으면 두 화면의 숫자가 갈릴 수 있다
    const snapshot = replayPersonalRatings(toPersonalMatches(games, userId), me?.ntrp ?? null, () => undefined)
    const rating = snapshot.matchesPlayed > 0 ? snapshot.rating : me?.ntrp
    // 마지막 게임이 움직인 만큼 — 「NTRP가 경기로 조정된다」를 홈에서 체감하는 한 줄
    const lastDelta = snapshot.history.at(-1)?.delta
    // 첫 게임 전 · 맞는 매칭 없음 — 그 자리를 「다음으로 해 볼 일」이 맡는다(12-27). 같은 곳으로 가는 한 줄 링크는 그때 숨긴다
    const showNextSteps = summary.games === 0 && !openMatches.some((m) => isFit(fits.get(m.id)))
    const calendarDays = myMatches.length > 0 || games.length > 0 ? buildCalendarDays(myMatches, games, userId) : null

    return (
        // 섹션 사이는 32px(12-24 오너 요청 — 24px에서는 숫자 칸 · 매칭 · 달력이 붙어 답답했다). 섹션 안(제목 ↔ 내용)은 12px 그대로
        <div className="space-y-8">
            {/* 지금 치는 매칭 — 있는 동안만, 맨 위에 한 카드로 강조한다(없으면 섹션도 없다) */}
            {live && <HomeLiveMatchCard match={live} />}

            {/* 다가오는 내 매칭이 진입 카드보다 먼저다(12-25 오너 결정 — 곧 칠 매칭이 홈의 첫 화면). 없으면 섹션째 내려가 한 줄이 된다 */}
            {upcoming.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-baseline justify-between">
                        <h2 className={TYPO.h3}>다가오는 내 매칭</h2>
                        <Link href="/matches?tab=mine" className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>내 매칭 전체</Link>
                    </div>
                    <DataList head={MATCH_HEAD} compact table label="다가오는 내 매칭">
                        {upcoming.map((m) => <MatchCard key={m.id} match={m} showJoined={false} roomy />)}
                    </DataList>
                </section>
            )}

            <HomeEntryCards />

            {/* 휴대폰 알림(PWA 2단계) — 공개 키가 없는 배포(출시 전 운영)에는 카드가 없다 */}
            {process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && <HomePushCard deviceOn={pushDevice !== null} />}

            <HomeNumbers games={summary.games} winRate={summary.winRate} rating={rating ?? null} lastDelta={lastDelta ?? null} stringView={stringView ?? null} />

            {/* 예정된 매칭이 없을 때의 한 줄 — 숫자 아래에서 열려 있는 매칭으로 보낸다 */}
            {upcoming.length === 0 && !showNextSteps && (
                <Link href="/matches" className={cn(CARD_BASE, CARD_HOVER, TYPO.body2, 'block p-4')}>
                    예정된 매칭이 없어요. 열려 있는 매칭을 둘러보세요 →
                </Link>
            )}

            {/* 달력은 다가오는 매칭 아래(12-23 오너 요청 — 곧 칠 매칭이 먼저 보인다) */}
            {calendarDays && <HomeCalendar days={calendarDays} today={today} />}

            {showNextSteps ? <HomeNextSteps /> : <HomeFitMatches matches={openMatches} fits={fits} />}

            {recentPosts.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-baseline justify-between">
                        <h2 className={TYPO.h3}>{NAV_LABEL.community} 최근 글</h2>
                        <Link href={COMMUNITY_PATH} className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>{NAV_LABEL.community} 전체</Link>
                    </div>
                    <RecentPostLinks posts={recentPosts} />
                </section>
            )}

            {/* 0게임의 예시 조각은 최근 경기 자리에(커뮤니티 최근 글 아래 — 12-15) */}
            {summary.games === 0 && <HomeExample today={today} />}

            {games.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-baseline justify-between">
                        <h2 className={TYPO.h3}>최근 경기</h2>
                        <span className="flex gap-3">
                            <Link href="/games" className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>{NAV_LABEL.games} 전체</Link>
                            <Link href={statsHref(userId)} className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>{NAV_LABEL.stats} 보기</Link>
                        </span>
                    </div>
                    <DataList grouped>
                        {/* 홈의 묶음은 모두 접어 둔다(12-23 오너 요청) — 머리 줄이 일시 · 전적을 말하고, 누르면 게임 줄이 펴진다 */}
                        {sessions.map((s) => <GameSessionBlock key={s.key} session={s} viewerId={userId} defaultOpen={false} />)}
                    </DataList>
                </section>
            )}
        </div>
    )
}
