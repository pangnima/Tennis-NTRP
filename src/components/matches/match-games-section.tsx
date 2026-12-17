import { EmptyState } from '@/components/common/empty-state'
import { MatchGameBoard } from '@/components/matches/board/match-game-board'
import { TYPO } from '@/lib/design/tokens'
import type { PoolPlayer } from '@/lib/games/board'
import type { ConfirmGuide } from '@/lib/matches/when'
import type { Game, MatchType } from '@/types'

type Props = {
    matchId: string
    matchType: MatchType
    durationMinutes: number
    games: Game[]
    /** 보드의 선수 풀 = 명단(회원 + 비회원, 탈퇴한 회원 제외) */
    roster: PoolPlayer[]
    isMember: boolean
    confirmed: boolean
    viewerId: string
    /** 보드 아래 「기록 마무리」 줄(`confirmGuide`, 12-17) — 참가 회원 · 확정 전에만 온다. 호스트에게는 [최종 확정]이 함께 선다 */
    guide: ConfirmGuide | null
}

/**
 * 매칭 상세의 게임 칸 — 참가자는 고치는 보드, 확정된 매칭·비참가자는 같은 보드를 읽기 전용으로(확정해도 모양이 바뀌지 않는다).
 * 보드 아래 「기록 마무리」 줄(12-17) — 스코어를 확인하라는 말과 자동 확정 시각(0133), 호스트에게는 [최종 확정](머리에서 옮겨 왔다).
 * 볼 게임이 없고 고칠 수도 없으면(비참가자 · 확정된 빈 매칭) 빈 자리 한 장.
 */
export function MatchGamesSection({ matchId, matchType, durationMinutes, games, roster, isMember, confirmed, viewerId, guide }: Props) {
    if (!(isMember && !confirmed) && games.length === 0) {
        return (
            <section className="space-y-3">
                <h2 className={TYPO.h3}>게임 0</h2>
                <EmptyState title="아직 기록된 게임이 없습니다" description={confirmed ? '확정된 매칭입니다' : '참가자가 되면 대진을 짜고 스코어를 입력할 수 있습니다'} />
            </section>
        )
    }
    return (
        <MatchGameBoard
            matchId={matchId} matchType={matchType} durationMinutes={durationMinutes}
            games={games} roster={roster} readOnly={!isMember || confirmed} meKey={isMember ? viewerId : undefined}
            confirm={guide && { guide }}
        />
    )
}
