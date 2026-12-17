import { Link } from '@/components/common/app-link'

import { ActionButton } from '@/components/common/action-button'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { MatchGameBoard } from '@/components/matches/board/match-game-board'
import { TEXT_LINK, TYPO } from '@/lib/design/tokens'
import { rosterPool } from '@/lib/games/board'
import { formatCourt } from '@/lib/matches/court'
import { displayMatchTitle } from '@/lib/matches/title'
import { confirmGuide, formatMatchWhen } from '@/lib/matches/when'
import { RECORD_NEW_PATH } from '@/lib/nav-items'
import { fetchMatchGames, fetchMatchGuests, fetchMatchMembers } from '@/lib/queries/matches'
import { cn } from '@/lib/utils'
import type { TennisMatch } from '@/types'

/**
 * 「게임 기록하기」의 **매칭 기록 화면** — 지금 치는 매칭(`pickLiveMatch`)이 있을 때 `/record`가 폼 대신 그린다(12-14).
 * 코트에서 게임이 끝날 때마다 여는 화면이라 **머리 한 줄 + 게임 보드만** 둔다: 참가자 표 · 정산 · 댓글은 [매칭룸 보기]로 가고,
 * 읽는 것도 명단 · 비회원 · 게임 셋뿐이다. 보드는 매칭 상세와 같은 컴포넌트(줄마다 [저장])이고, 열자마자 다음에 적을 내 게임으로 스크롤한다.
 * 보드 아래에는 매칭룸과 같은 「기록 마무리」 줄(12-17 — 확인하라는 말 · 자동 확정 시각 · 호스트의 [최종 확정]). 전에는 이 화면에
 * 확정 수단이 없어, 여기서 스코어를 넣은 호스트가 확정을 찾지 못했다. 확정하면 매칭룸으로 간다(확정된 매칭은 「치는 중」에서 빠진다).
 * 이 매칭과 상관없는 경기는 맨 아래 「매칭 없이 기록하기」(빈 폼 — 하단 탭 기록 시트의 「개인 기록 등록」과 같은 곳).
 */
export async function RecordLiveMatch({ match, viewerId }: { match: TennisMatch; viewerId: string }) {
    const [members, guests, games] = await Promise.all([
        fetchMatchMembers(match.id, viewerId), fetchMatchGuests(match.id, viewerId), fetchMatchGames(match.id, false, viewerId),
    ])
    // 「치는 중」은 확정 전 매칭만 고른다(`pickLiveMatch`) — 확정 여부는 따로 보지 않는다
    const guide = confirmGuide(match, { hasScore: games.some((g) => g.sets.length > 0), isHost: match.hostId === viewerId })
    return (
        <PageContainer>
            <PageHeader
                eyebrow="현재 진행 중인 매칭"
                title={displayMatchTitle(match)}
                info={[formatMatchWhen(match), formatCourt(match.courtName, match.courtNo)].filter(Boolean).join(' · ')}
                actions={<ActionButton href={`/matches/${match.id}`} size="md">매칭룸 보기</ActionButton>}
            />
            <MatchGameBoard
                matchId={match.id} matchType={match.matchType} durationMinutes={match.durationMinutes}
                games={games} roster={rosterPool(members, guests)} meKey={viewerId} focusNext
                confirm={guide && { guide, after: `/matches/${match.id}` }}
            />
            <p className={cn(TYPO.body2Muted, 'break-keep')}>
                이 매칭과 따로 친 경기라면 <Link href={RECORD_NEW_PATH} className={TEXT_LINK}>매칭 없이 기록하기</Link>
            </p>
        </PageContainer>
    )
}
