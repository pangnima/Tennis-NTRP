import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import Link from 'next/link'
import { Info } from 'lucide-react'

import { EmptyState } from '@/components/common/empty-state'
import { Notice } from '@/components/common/notice'
import { PageContainer } from '@/components/common/page-container'
import { PhotoBackdrop } from '@/components/common/photo-backdrop'
import { MatchGameBoard } from '@/components/matches/board/match-game-board'
import { InviteJoinPanel } from '@/components/matches/invite/invite-join-panel'
import { InviteRoster } from '@/components/matches/invite/invite-roster'
import { InviteUnavailable } from '@/components/matches/invite/invite-unavailable'
import { MatchHeadline } from '@/components/matches/match-headline'
import { LINK_HIT, TYPO } from '@/lib/design/tokens'
import { guestLinkPath } from '@/lib/matches/guest-link'
import { claimDeadlineText, inviteClaimOpen, inviteJoinBlocked } from '@/lib/matches/invite'
import { displayMatchTitle } from '@/lib/matches/title'
import { fetchInvitedMatch } from '@/lib/queries/invite'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ join?: string }> }

/** 참가하지 못한 이유를 말하는 줄의 「매칭 리스트로」 — 글자는 그대로, 누름 영역만 넓힌다 */
const LINK = cn('font-medium text-foreground underline underline-offset-2', LINK_HIT)

/** 메신저에 붙였을 때 방 제목이 보이게 — 링크를 가진 사람만 여는 화면이라 검색에는 올리지 않는다 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { token } = await params
    const view = await fetchInvitedMatch(token)
    return { title: view ? `${displayMatchTitle(view.match)} · 초대` : '초대 링크', robots: { index: false, follow: false } }
}

/**
 * 초대받은 매칭(0108) — **로그인 없이** 열린다(보호 라우트가 아니다, `/guide`처럼 비로그인 셸).
 * 초대 링크(`/matches/join/<token>`)를 연 비로그인 방문자가 여기로 온다: 매칭 요약 → [회원으로 참가]/[비회원으로 참가] →
 * 참가자(이름·성별·구분) → 대진·스코어(읽기 전용 보드). 비회원으로 등록한 사람이 대진을 확인하러 다시 여는 화면이기도 하다.
 * 명단에 비회원이 있고 확정 전이면 참가 버튼보다 먼저 **「명단에서 내 이름을 골라 주세요」**가 선다(12-15 — 가입하면 그 기록이 계정으로 이어진다).
 * 호스트가 건넨 **전용 링크**로 왔으면 그 이름이 이미 골라져 있다(착지 라우트가 쿠키를 심는다). 가져올 수 있는 기한은 자동 확정 시각
 * (경기 종료 + 24시간, 0133)이라 날짜로 말한다 — 고른 이름은 [가입]·[로그인] 링크의 `next`에 꼬리표로도 실려 다른 브라우저에서도 따라간다.
 * 로그인한 회원이 열면 지금처럼 바로 참가시킨다(착지 라우트가 참가시키고 상세로 보낸다). 매칭 종료 7일 뒤에는 닫힌다(DB).
 * **열리지 않는 링크는 이 화면이 맡는다**(12-16) — 없는 토큰·닫힌 링크면 로그인 여부와 상관없이 「초대 링크를 열 수 없습니다」와 갈 곳 둘을 보인다.
 * 착지 라우트가 참가에 실패해 `?join=blocked`로 되돌려 보낸 경우(확정·모집 마감·정원)에는 맨 위 한 줄로 이유를 말하고 매칭 내용은 그대로 보여 준다.
 * 맨 위 낮은 사진 띠(12-10) — 메신저로 링크를 받은 사람이 처음 보는 화면이라 서비스의 첫인상을 맡긴다. 글자를 올리지 않는 장식이라
 * 라이트·다크 어느 쪽에서도 대비를 따로 재지 않는다. 라켓이 사진 오른쪽에 있어 좁은 화면에서도 그쪽을 남긴다.
 */
export default async function InvitePage({ params, searchParams }: Props) {
    const { token } = await params
    const { join } = await searchParams
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    const view = await fetchInvitedMatch(token)
    // 없는 토큰·닫힌 링크 — 로그인한 사람에게도 같은 화면을 보여 준다(예전에는 매칭 목록의 한 줄로 떨어졌다)
    if (!view) {
        return (
            <PageContainer>
                <InviteUnavailable loggedIn={!!user} />
            </PageContainer>
        )
    }
    // 열리는 링크를 로그인한 회원이 열면 착지 라우트가 참가시키고 매칭으로 보낸다(참가 실패는 `?join=blocked`로 돌아온다)
    if (user && join !== 'blocked') redirect(`/matches/join/${token}`)
    const { match, hostName, roster, games, pool, me } = view

    return (
        <PageContainer>
            {user && join === 'blocked' && (
                <Notice tone="spot" icon={<Info aria-hidden className="mt-0.5 size-4 shrink-0 text-spot" />} title="초대 링크로 참가하지 못했습니다">
                    이미 최종 확정됐거나 모집이 마감됐거나 정원이 찼습니다. 아래에서 매칭 내용을 확인하고, 자리가 필요하면 호스트에게 알려 주세요.{' '}
                    <Link href="/matches" className={LINK}>매칭 리스트로</Link>
                </Notice>
            )}
            <div className="relative h-28 overflow-hidden rounded-2xl sm:h-36">
                <PhotoBackdrop slot="inviteBand" decorative preload sizes="(min-width: 1280px) 1232px, 100vw" position="object-[85%_50%]" />
            </div>
            {/* eyebrow의 넓은 자간은 영문 대문자용이라 한글에는 푼다 */}
            <MatchHeadline match={match} hostName={hostName} headcount={roster.length} eyebrow={<span className="tracking-normal">초대받은 매칭</span>} />
            <InviteJoinPanel
                token={token} matchType={match.matchType} hostName={hostName}
                takenKeys={roster.map((r) => r.key)} guestNames={roster.filter((r) => r.kind === 'guest').map((r) => r.name)}
                blocked={inviteJoinBlocked(view)} confirmed={!!match.confirmedAt} me={me}
                claimOpen={inviteClaimOpen(view)} claimDeadline={claimDeadlineText(match)} claimNext={me && guestLinkPath(token, me.name)}
            />
            <InviteRoster roster={roster} capacity={match.capacity} meKey={me?.key} />
            {games.length > 0 ? (
                <MatchGameBoard
                    matchId={match.id} matchType={match.matchType} durationMinutes={match.durationMinutes}
                    games={games} roster={pool} readOnly meKey={me?.key}
                />
            ) : (
                <section className="space-y-3">
                    <h2 className={TYPO.h3}>게임 0</h2>
                    <EmptyState title="아직 대진이 없습니다" description="참가자가 대진을 짜면 여기에 보입니다" />
                </section>
            )}
        </PageContainer>
    )
}
