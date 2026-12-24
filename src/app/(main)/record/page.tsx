import { FORM_PAGE_WIDE } from '@/lib/design/tokens'
import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { GameForm } from '@/components/record/game-form'
import { RecordLiveMatch } from '@/components/record/record-live-match'
import { recentCourtNames, recordDefaults } from '@/lib/games/defaults'
import { fetchFriendPool } from '@/lib/queries/friends'
import { continueDefaults, parseRecordMode, pickLiveSession } from '@/lib/games/live'
import { NAV_LABEL } from '@/lib/nav-items'
import { fetchUserGames } from '@/lib/queries/games'
import { fetchMyLiveMatch } from '@/lib/queries/matches'
import { fetchUserById } from '@/lib/queries/users'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: NAV_LABEL.record }

type Props = { searchParams: Promise<{ match?: string; mode?: string }> }

/**
 * 게임 기록하기 — **지금 기록할 곳**을 골라 그린다(12-14, 규칙은 `lib/games/live.ts`):
 *   ① 지금 치는 매칭(내가 참가 · 확정 전 · 시작 30분 전 ~ 종료 1시간 30분 뒤)이 있으면 그 매칭의 **기록 화면**(보드만 — `RecordLiveMatch`)
 *   ② 없고 오늘 적던 직접 기록 자리가 범위 안이면 그 자리에 **이어 적는 폼**(경기 정보 · 참가자 · 직전 대진이 채워지고 접힌다)
 *   ③ 둘 다 없으면 빈 폼. `?mode=new`는 ①②를 건너뛴다 — 하단 탭 가운데 시트의 「개인 기록 등록」과 두 화면의 「새 기록」 링크가 그 주소다.
 * 폼은 매칭 없이 친 경기를 한 장에 남긴다(경기 정보 → 누구와 → 게임, 0105). 회원·비회원을 가리지 않고, 저장하면 곧 반영된다.
 * 매칭 안의 게임을 폼으로 받지는 않는다 — 보드가 대진과 스코어를 함께 받는다(옛 `?match=` 주소는 매칭 화면으로 보낸다).
 */
export default async function RecordPage({ searchParams }: Props) {
    const { match: matchId, mode } = await searchParams
    if (matchId) redirect(`/matches/${encodeURIComponent(matchId)}`)

    const user = await getViewer()
    if (!user) redirect('/login')

    const auto = parseRecordMode(mode) === 'auto'
    const now = new Date()
    const liveMatch = auto ? await fetchMyLiveMatch(user.id) : null
    if (liveMatch) return <RecordLiveMatch match={liveMatch} viewerId={user.id} />

    const [me, games, friends] = await Promise.all([fetchUserById(user.id), fetchUserGames(user.id, user.id), fetchFriendPool(user.id)])
    const session = auto ? pickLiveSession(games, now) : null
    const continued = session ? continueDefaults(session, user.id) : null
    const base = { viewerId: user.id, viewerName: me?.name ?? '나', returnTo: '/games', friends }
    return (
        <PageContainer>
            <PageHeader
                className={FORM_PAGE_WIDE}
                title={NAV_LABEL.record}
                description={continued
                    ? '오늘 적던 자리에 이어서 적습니다. 스코어만 넣고 저장하면 같은 묶음에 붙고, 참가한 회원 모두의 전적에 바로 반영됩니다'
                    : '매칭 없이 친 경기를 적습니다. 저장하면 참가한 회원 모두의 전적에 바로 반영되고, 틀린 스코어는 참가자 누구나 고칠 수 있습니다'}
            />
            <div className={FORM_PAGE_WIDE}>
                {/* key — 주소의 `?mode=`만 바뀌면 폼이 그대로 남아 초기값을 다시 읽지 않는다. 이어 적는 자리가 바뀌거나 「새 기록」으로 가면 새로 연다 */}
                <GameForm
                    key={continued ? ['continue', continued.playedAt, continued.playedTime, continued.courtName, continued.courtNo, continued.matchType].join('|') : 'blank'}
                    recentCourtNames={recentCourtNames(games)}
                    defaults={continued
                        ? { ...base, ...continued, continued: { count: continued.count } }
                        : { ...base, matchType: 'singles', ...recordDefaults(games) }}
                />
            </div>
        </PageContainer>
    )
}
