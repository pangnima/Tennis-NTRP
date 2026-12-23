/**
 * 경기 결과 공유 — 묶음 하나를 **글자**로(순수 함수). 공유 문구(복사 · 공유 시트)와 공유 카드(1080×1350 PNG)가 같은 재료를 읽는다.
 * 전부 **내 관점**이다(전적 · 점수 · 승패). 남의 이름은 싣지 않는다 — 점수와 전적만으로 말한다(카드는 서비스 밖으로 나가는 그림이다).
 * 글자 규칙은 화면과 같다: 세는 단위 「게임」 · 스코어 「6:4」 · 전적 「4게임 3승 1패」. 이모지는 쓰지 않는다.
 */
import { MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { formatScore, formatTally, OUTCOME_LABEL } from '@/lib/design/outcome'
import { SURFACE_LABELS } from '@/lib/design/surface'
import { gameOutcome, sessionTally, sessionWhen, type GameSession } from '@/lib/games/list'
import { findSeat, setsForSeat } from '@/lib/games/perspective'
import { formatCourt } from '@/lib/matches/court'

/** 문구 · 카드의 맨 아래 줄 */
export const SHARE_BRAND_LINE = 'ntrp.me — 테니스 매칭·경기 기록'
/** 카드에 그리는 게임 줄의 상한 — 넘으면 「외 N게임」(1350px 안에 두 단 × 네 줄) */
export const SHARE_CARD_ROWS = 8
/** 카드의 제목 한 줄에 서는 글자 수 — 넘으면 말줄임(방 제목은 40자까지 적을 수 있다) */
const SHARE_TITLE_MAX = 22

export type ShareOutcome = 'win' | 'loss' | 'draw'
export type ShareRow = { no: number; score: string; outcome: ShareOutcome; outcomeLabel: string }

/** 묶음의 게임마다 내 관점의 점수와 승패(1게임부터) — 내가 뛰지 않았거나 스코어가 없는 게임은 없다 */
export function sessionShareRows(session: GameSession, viewerId: string): ShareRow[] {
    return session.games.flatMap((game, i) => {
        const seat = findSeat(game, viewerId)
        const set = seat && setsForSeat(game, seat)[0]
        const outcome = gameOutcome(game, viewerId)
        if (!set || !outcome) return []
        return [{ no: i + 1, score: formatScore(set.me, set.opp), outcome, outcomeLabel: OUTCOME_LABEL[outcome] }]
    })
}

/** 묶음의 이름 — 매칭이면 방 제목, 없으면 「남복 매칭」 · 직접 기록은 「남복 경기」 */
export function sessionShareTitle(session: GameSession): string {
    const title = session.title?.trim()
    if (title) return title
    return `${MATCH_TYPE_LABELS[session.matchType]} ${session.kind === 'match' ? '매칭' : '경기'}`
}

/**
 * 공유 문구 — 세 줄:
 *   12.20 (토) 14:00~16:00 · 서남물재생센터 · 남복
 *   4게임 3승 1패 (6:4 3:6 6:2 6:4)
 *   ntrp.me — 테니스 매칭·경기 기록
 */
export function sessionShareText(session: GameSession, viewerId: string): string {
    const rows = sessionShareRows(session, viewerId)
    const head = [sessionWhen(session), formatCourt(session.courtName, session.courtNo), MATCH_TYPE_LABELS[session.matchType]].filter(Boolean).join(' · ')
    const tally = formatTally(sessionTally(session, viewerId))
    const scores = rows.length > 0 ? ` (${rows.map((r) => r.score).join(' ')})` : ''
    return [head, `${tally}${scores}`, SHARE_BRAND_LINE].join('\n')
}

export type ShareCard = {
    title: string
    when: string
    /** 코트 · 표면 — 둘 다 없으면 빈 글자 */
    place: string
    typeLabel: string
    tally: string
    rows: ShareRow[]
    /** 카드에 못 그린 게임 수 — 0이면 줄이 없다 */
    more: number
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

/** 카드 한 장의 글자 — 그리는 쪽(`lib/og/session-card.tsx`)은 이 값을 놓기만 한다 */
export function sessionShareCard(session: GameSession, viewerId: string): ShareCard {
    const rows = sessionShareRows(session, viewerId)
    const place = [formatCourt(session.courtName, session.courtNo), session.surface && SURFACE_LABELS[session.surface]].filter(Boolean).join(' · ')
    return {
        title: clip(sessionShareTitle(session), SHARE_TITLE_MAX),
        when: sessionWhen(session),
        place: clip(place, 30),
        typeLabel: MATCH_TYPE_LABELS[session.matchType],
        tally: formatTally(sessionTally(session, viewerId)),
        rows: rows.slice(0, SHARE_CARD_ROWS),
        more: Math.max(rows.length - SHARE_CARD_ROWS, 0),
    }
}

/**
 * 이 묶음이 내 NTRP를 움직인 만큼 — `points`는 레이팅 재생의 기록(게임 id · 그 게임 뒤의 값 · 변동).
 * 묶음의 게임이 기록에 하나도 없으면(무승부뿐 · 재료 없음) null — 카드는 그 줄을 그리지 않는다.
 */
export function sessionRatingMove(
    session: GameSession, points: ReadonlyArray<{ matchId: string; ratingAfter: number; delta: number }>,
): { after: number; delta: number } | null {
    const ids = new Set(session.games.map((g) => g.id))
    const mine = points.filter((p) => ids.has(p.matchId))
    if (mine.length === 0) return null
    return { after: mine[mine.length - 1].ratingAfter, delta: mine.reduce((sum, p) => sum + p.delta, 0) }
}
