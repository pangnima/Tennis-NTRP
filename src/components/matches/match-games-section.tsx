import { EmptyState } from '@/components/common/empty-state'
import { Notice } from '@/components/common/notice'
import { MatchGameBoard } from '@/components/matches/board/match-game-board'
import { TYPO } from '@/lib/design/tokens'
import type { PoolPlayer } from '@/lib/games/board'
import { cn } from '@/lib/utils'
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
    /** 자동 확정 안내(0133) — 참가 회원 · 확정 전에만 온다 */
    autoConfirm: { text: string; overdue: boolean } | null
}

/**
 * 매칭 상세의 게임 칸 — 참가자는 고치는 보드, 확정된 매칭·비참가자는 같은 보드를 읽기 전용으로(확정해도 모양이 바뀌지 않는다).
 * 보드 아래 자동 확정(0133) 한 줄 — 기한 전에는 시각을, 지났으면 곧 잠긴다는 주의를 눈에 띄게.
 * 볼 게임이 없고 고칠 수도 없으면(비참가자 · 확정된 빈 매칭) 빈 자리 한 장.
 */
export function MatchGamesSection({ matchId, matchType, durationMinutes, games, roster, isMember, confirmed, viewerId, autoConfirm }: Props) {
    if (!(isMember && !confirmed) && games.length === 0) {
        return (
            <section className="space-y-3">
                <h2 className={TYPO.h3}>게임 0</h2>
                <EmptyState title="아직 기록된 게임이 없습니다" description={confirmed ? '확정된 매칭입니다' : '참가자가 되면 대진을 짜고 스코어를 입력할 수 있습니다'} />
            </section>
        )
    }
    return (
        <>
            <MatchGameBoard
                matchId={matchId} matchType={matchType} durationMinutes={durationMinutes}
                games={games} roster={roster} readOnly={!isMember || confirmed} meKey={isMember ? viewerId : undefined}
            />
            {autoConfirm && (autoConfirm.overdue
                ? <Notice variant="inline" tone="spot">{autoConfirm.text}</Notice>
                : <p className={cn(TYPO.caption, 'break-keep')}>{autoConfirm.text}</p>)}
        </>
    )
}
