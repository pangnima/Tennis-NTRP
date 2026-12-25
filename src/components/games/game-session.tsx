import { chipClass } from '@/components/common/chip-class'
import { Link } from '@/components/common/app-link'

import { GameHistory } from '@/components/games/game-history'
import { GameRow } from '@/components/games/game-row'
import { GameSessionFold } from '@/components/games/game-session-fold'
import { GameSessionMemo } from '@/components/games/game-session-memo'
import { GameSessionShare } from '@/components/games/share-session-dialog'
import { getMatchTypeBadgeClass, MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { ROLE_LABEL, rolePillClass } from '@/lib/design/member-badges'
import { SURFACE_LABELS } from '@/lib/design/surface'
import { TEXT_LINK, TYPO } from '@/lib/design/tokens'
import type { GameEdit } from '@/lib/games/history'
import { formatTally } from '@/lib/design/outcome'
import { sessionTally, sessionWhen, type GameSession } from '@/lib/games/list'
import { sessionShareText } from '@/lib/games/share-text'
import { formatCourt } from '@/lib/matches/court'
import { cn } from '@/lib/utils'

/** 묶음 하나가 카드 한 장 — 넓은 자리에서도 묶음끼리 떨어져 있다(`DataList grouped`). 한 테두리에 붙이면 어디서 묶음이 바뀌는지 안 보인다 */
const CARD = 'overflow-hidden rounded-lg border border-border bg-card shadow-card'

/** 머리 줄의 덩어리 사이 세로선 — 넓은 자리(한 줄)에서만. 좁은 자리는 줄바꿈되어 간격이 가른다 */
function HeadRule() {
    return <span aria-hidden className="h-3.5 w-px shrink-0 bg-border @max-4xl:hidden" />
}

type Props = {
    session: GameSession
    viewerId: string
    /** 이 묶음의 수정 기록(오래된 것부터) — 없으면 아코디언을 그리지 않는다 */
    edits?: GameEdit[]
    /** 처음부터 펼쳐 둘지 — 기본은 펼침(예시 조각은 그대로). `/games`는 맨 위(가장 최근) 묶음만 펼치고, 홈은 모두 접는다(12-23) */
    defaultOpen?: boolean
    /** 머리 줄에 [공유](공유 카드 팝업)를 둔다 — `/games`만 켠다. 홈 · 예시 · 랜딩 · 가이드의 묶음에는 없다 */
    share?: boolean
}

/**
 * 게임 **묶음** — 같은 자리에서 친 게임들(매칭 게임 = 같은 매칭, 직접 기록 = 같은 날짜·시각·코트·종목).
 * `DataList grouped` 안에서 그린다.
 *   · 머리 줄(진한 바탕 · **누르면 아래가 접히고 펴진다** — `GameSessionFold`): 일시(「11.26 (목) 20:00~22:00」) · 경기장 · [종목][구분] · 매칭 제목(누르면 그 매칭) · 내 전적(「4게임 3승 1패」)
 *     + 칩 뒤 「4명」(함께 친 인원 — 매칭은 명단, 직접 기록은 그 묶음의 선수) + 오른쪽 끝 펼침/접힘 화살표
 *     + `share`면 전적 뒤 **[공유]**(좁은 자리는 맨 아랫줄 오른쪽 — 첫 줄은 일시 · 전적 · 화살표로 꽉 찬다)
 *   · 메모 줄(`GameSessionMemo`): 매칭 메모·게임 메모를 한 번만 — 있을 때만
 *   · 게임 줄(`GameRow`): 1게임부터 · 맨 아래 「수정 기록 N」 아코디언
 * 공통 정보는 머리 줄이 한 번만 말한다. 넓든 좁든 묶음 하나가 카드 한 장이고, 넓은 자리에서는 그 안의 게임 줄이 표의 줄이다.
 */
export function GameSessionBlock({ session, viewerId, edits = [], defaultOpen = true, share = false }: Props) {
    const place = [formatCourt(session.courtName, session.courtNo), session.surface && SURFACE_LABELS[session.surface]].filter(Boolean).join(' · ')
    return (
        <section className={CARD}>
            {/* 좁은 자리는 세 줄로 선다(order) — 일시 … 전적 / 경기장 / 칩 · 인원 · 매칭 제목. 넓은 자리는 DOM 순서대로 한 줄 */}
            <GameSessionFold defaultOpen={defaultOpen} label={sessionWhen(session)} header={
                <>
                    <span className={cn(TYPO.body2Strong, 'tabular-nums @max-4xl:order-1')}>{sessionWhen(session)}</span>
                    {place && <><HeadRule /><span className={cn(TYPO.body2, '@max-4xl:order-3 @max-4xl:basis-full')}>{place}</span></>}
                    <HeadRule />
                    <span className="flex items-center gap-1.5 @max-4xl:order-4">
                        <span className={cn(chipClass(), getMatchTypeBadgeClass(session.matchType))}>{MATCH_TYPE_LABELS[session.matchType]}</span>
                        <span className={rolePillClass(session.role)}>{ROLE_LABEL[session.role]}</span>
                        <span className={cn(TYPO.body2, 'ml-1 tabular-nums')}>{session.people}명</span>
                    </span>
                    {session.matchId && (
                        <Link href={`/matches/${session.matchId}`} className={cn(TYPO.body2, TEXT_LINK, 'min-w-0 break-keep @max-4xl:order-5')}>
                            {session.title ?? '매칭 보기'}
                        </Link>
                    )}
                    <span className={cn(TYPO.body2, 'ml-auto shrink-0 tabular-nums @max-4xl:order-2')}>{formatTally(sessionTally(session, viewerId))}</span>
                    {share && session.games[0] && (
                        <GameSessionShare
                            gameId={session.games[0].id} text={sessionShareText(session, viewerId)} fileName={`ntrp-${session.playedAt}.png`}
                            label={sessionWhen(session)} className="@max-4xl:order-6 @max-4xl:ml-auto"
                        />
                    )}
                </>
            }>
                <GameSessionMemo memos={session.memos} />
                {/* 게임 줄 묶음이 표 하나(12-16) — 행마다 `role="row"`·칸마다 `role="cell"`(GameRow)이라 그릇이 필요하다.
                    `divide-y`는 이 그릇이 이어받는다(바깥과 같은 구분선 — 줄 사이는 그 안에서) */}
                <div role="table" aria-label={`${sessionWhen(session)} 게임`} className="divide-y divide-border">
                    {session.games.map((game, i) => <GameRow key={game.id} game={game} index={i} viewerId={viewerId} />)}
                </div>
                <GameHistory edits={edits} viewerId={viewerId} />
            </GameSessionFold>
        </section>
    )
}
