import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { MatchCommentsSection } from '@/components/matches/comments/match-comments-section'
import { MatchHeaderActions } from '@/components/matches/match-actions'
import { MatchApplicationList } from '@/components/matches/match-application-list'
import { GuestClaimedNotice, MatchConfirmedNote, MatchNotFound, PayUnavailableNotice } from '@/components/matches/match-detail-notes'
import { MatchGamesSection } from '@/components/matches/match-games-section'
import { MatchHeadline } from '@/components/matches/match-headline'
import { MatchMembersSection } from '@/components/matches/match-members-section'
import { MatchPasswordGate } from '@/components/matches/match-password-gate'
import { MatchPushWarning } from '@/components/matches/match-push-warning'
import { rosterPool } from '@/lib/games/board'
import { COMMENTS_PAGE, commentsClosed } from '@/lib/matches/comments'
import { isMatchFull } from '@/lib/matches/fee'
import { guestLinkPath } from '@/lib/matches/guest-link'
import { GUEST_CLAIMED_NOTICE } from '@/lib/matches/invite'
import { buildMemberSettlement } from '@/lib/matches/settlement'
import { confirmGuide, matchAutoConfirmAt, showsClosedChip } from '@/lib/matches/when'
import { memberLabel } from '@/lib/profile/mask-name'
import { PAY_UNAVAILABLE_NOTICE } from '@/lib/profile/payout-account'
import { fetchMatchComments } from '@/lib/queries/comments'
import {
    fetchHasApplied, fetchInviteToken, fetchMatchApplicants, fetchMatchById, fetchMatchGames, fetchMatchGuests, fetchMatchMembers,
} from '@/lib/queries/matches'
import { fetchFriends } from '@/lib/queries/friends'
import { fetchRecentPartners } from '@/lib/queries/partners'
import { fetchMatchSettlement, fetchMyPayoutHint } from '@/lib/queries/settlement'
import { fetchUserById } from '@/lib/queries/users'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: '매칭' }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ c?: string; notice?: string }> }

/**
 * 매칭 상세 — 위에서 아래로 한 줄기: 언제·어디서 → (호스트) 참가 신청 → 참가자 → 게임 보드(대진 + 스코어).
 * 입구는 둘(0099): 공개 매칭은 제목 오른쪽 [참가 신청] → 호스트 승인, 비공개 매칭은 비밀번호 카드(맞으면 바로 참가). 「클럽 회원만」(0152)은 클럽 회원의 [참가].
 * 비공개 매칭의 명단·게임은 참가자에게만 보인다. 상태는 둘뿐(확정 전/확정됨)이다.
 * 참가자는 회원 + **명단의 비회원**(0108) — 인원·정원·1인당 금액이 둘을 함께 센다.
 * 화면은 셋이다: 참가자 · 게임 보드 · 댓글. **정산(0121)은 참가자 표에 녹아 있다**(12-10 — 제목의 진행 상황, 줄의 「정산」 칸,
 * 제목 오른쪽 [계좌 복사]) — 참가 회원에게만, 호스트가 시작해야 보인다. 맨 아래 「댓글」(0119)도 참가 회원에게만 — 최근 30개, `?c=`가 30씩 늘린다. 확정된 매칭에도 쓴다.
 *
 * **조회는 두 물결**(12-17 4단계 — `docs/perf/navigation-latency.md`): 예전에는 이 화면이 순차 왕복 다섯(문서 기준 깊이 8)이었다.
 * ① `id`만 있으면 되는 다섯을 한꺼번에(매칭 · 명단 · 비회원 · 게임 · 내 신청) ② 참가자/호스트에게만 있는 것들(호스트 행 ·
 * 신청 목록 · 초대 토큰 · 내 정산 계좌 · 댓글 · 정산 · 최근 함께 친 사람). 게임은 확정 여부를 기다리지 않고 먼저 받아 `locked`만 뒤에 씌운다.
 */
export default async function MatchDetailPage({ params, searchParams }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const { id } = await params
    // ① id만으로 되는 조회 — 게임은 확정 여부를 모른 채 먼저 받고(`matchConfirmed: false`) 아래에서 잠금만 덧씌운다
    const [match, members, guests, rawGames, hasApplied] = await Promise.all([
        fetchMatchById(id),
        fetchMatchMembers(id, user.id),
        fetchMatchGuests(id, user.id),
        fetchMatchGames(id, false, user.id),
        fetchHasApplied(id, user.id),
    ])
    if (!match) return <MatchNotFound />
    const confirmed = !!match.confirmedAt
    const games = confirmed ? rawGames.map((g) => (g.locked ? g : { ...g, locked: true })) : rawGames
    const isHost = match.hostId === user.id
    const isMember = members.some((m) => m.id === user.id)
    const { c, notice } = await searchParams
    const shownComments = Math.min(Math.max(Number(c) || COMMENTS_PAGE, COMMENTS_PAGE), 3000)
    // 초대 링크에서 비회원 자리를 내 계정으로 승계하고 돌아왔다(0130) — 명단에서 이름이 바뀐 이유를 한 줄로 알린다
    const guestClaimed = notice === GUEST_CLAIMED_NOTICE && isMember

    // ② 참가자/호스트 판정이 있어야 부를 수 있는 것들 — 한꺼번에
    const [host, applicants, inviteToken, myAccount, commentList, settlementData, recentPartners, friends] = await Promise.all([
        fetchUserById(match.hostId),
        isHost ? fetchMatchApplicants(id, user.id) : [],
        isHost ? fetchInviteToken(id) : null,
        isHost ? fetchMyPayoutHint() : null,
        isMember ? fetchMatchComments(id, shownComments, user.id) : null,
        isMember ? fetchMatchSettlement(id) : null,
        // [회원 초대] 팝업의 「최근 함께 친 사람」 · 「친구」(0144) — 초대는 호스트 · 확정 전에만 있다
        isHost && !confirmed ? fetchRecentPartners(user.id) : [],
        isHost && !confirmed ? fetchFriends(user.id) : [],
    ])
    // 호스트의 화면 이름(12-15 밤 — 「닉네임(김*수)」, 비참가자의 머리·비밀번호 관문에도 실명을 보내지 않는다)
    const hostName = host ? memberLabel({ name: host.name, nickname: host.nickname, deleted: !!host.deletedAt }, { self: host.id === user.id }) : ''
    // 정산 한 벌(참가자 표가 읽는다) — 명단은 회원 + 비회원
    const settle = settlementData
        ? buildMemberSettlement({ data: settlementData, members, guests, hostId: match.hostId, courtFee: match.courtFee, viewerId: user.id, myAccount })
        : null
    const locked = !match.isListed && !isMember
    // 보드의 선수 풀 = 명단(회원 + 비회원, 탈퇴한 회원 제외)
    const roster = rosterPool(members, guests)
    const closed = !!match.closedAt && !confirmed
    // 정원(0104) — 차면 신청·입장이 닫힌다. 비공개 매칭에 참가하기 전에는 인원을 셀 수 없다(입장할 때 DB가 판정)
    const headcount = locked ? null : members.length + guests.length
    const full = !confirmed && isMatchFull(match.capacity, headcount)
    const scoredCount = games.filter((g) => g.sets.length > 0).length
    // 보드 아래 「기록 마무리」 줄(12-17) — 확인하라는 말 · 자동 확정 시각(경기 종료 + 24시간, 0133 — 고쳐도 늦춰지지 않는다) ·
    // 호스트의 [최종 확정](머리에서 옮겨 왔다). 비회원 자리 승계도 그 시각에 닫힌다
    const now = new Date()
    const guide = isMember && !confirmed ? confirmGuide(match, { hasScore: scoredCount > 0, isHost }, now) : null
    // 비회원마다의 전용 초대 링크 — 호스트에게만(토큰이 호스트에게만 온다), 승계가 열려 있는 동안만
    const guestLinks = inviteToken && !confirmed && matchAutoConfirmAt(match).getTime() > now.getTime()
        ? Object.fromEntries(guests.map((g) => [g.id, guestLinkPath(inviteToken, g.name)]))
        : undefined

    return (
        <PageContainer>
            {guestClaimed && <GuestClaimedNotice />}
            {notice === PAY_UNAVAILABLE_NOTICE && <PayUnavailableNotice />}
            <MatchHeadline
                match={match} hostName={hostName} headcount={headcount} hideNotes={locked}
                actions={
                    <MatchHeaderActions
                        matchId={match.id} isHost={isHost} isMember={isMember} isListed={match.isListed} confirmed={confirmed}
                        scoredCount={scoredCount} hasApplied={hasApplied} clubOnly={match.clubOnly}
                        applicationClosed={showsClosedChip(match, new Date(), headcount)}
                    />
                }
            />
            {/* 알림 받는 기기가 없는 참가 회원에게 — 놓친 알림의 불이익을 매칭룸에서 말한다(12-15) */}
            {isMember && !confirmed && <MatchPushWarning />}
            {confirmed && <MatchConfirmedNote />}

            {locked ? (
                !confirmed && <MatchPasswordGate matchId={match.id} hostName={hostName || '호스트'} hostId={host && !host.deletedAt ? match.hostId : undefined} closed={closed} />
            ) : (
                <>
                    {isHost && !confirmed && <MatchApplicationList matchId={match.id} applicants={applicants} full={full} />}
                    <MatchMembersSection
                        matchId={match.id} matchType={match.matchType} viewerId={user.id} members={members} guests={guests}
                        isHost={isHost} isMember={isMember} confirmed={confirmed} isListed={match.isListed} inviteToken={inviteToken}
                        closed={closed} applicantCount={applicants.length} capacity={match.capacity} settle={settle} guestLinks={guestLinks}
                        recentPartners={recentPartners} friends={friends.map((f) => ({ userId: f.id, name: f.label }))}
                    />
                    <MatchGamesSection
                        matchId={match.id} matchType={match.matchType} durationMinutes={match.durationMinutes} games={games} roster={roster}
                        isMember={isMember} confirmed={confirmed} viewerId={user.id} guide={guide}
                    />
                    {commentList && (
                        <MatchCommentsSection
                            matchId={match.id} comments={commentList.comments} total={commentList.total} viewerId={user.id} isHost={isHost}
                            closed={commentsClosed(match)}
                            moreHref={commentList.total > commentList.comments.length ? `/matches/${match.id}?c=${shownComments + COMMENTS_PAGE}` : null}
                        />
                    )}
                </>
            )}
        </PageContainer>
    )
}
