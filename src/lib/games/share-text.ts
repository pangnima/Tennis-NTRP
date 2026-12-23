/**
 * 경기 결과 공유 — 묶음 하나를 **글자**로(순수 함수). 공유 문구(복사 · 공유 시트)와 공유 카드(1080×1350 PNG)가 같은 재료를 읽는다.
 * 전부 **내 관점**이다(전적 · 점수 · 승패). **문구에는 남의 이름을 싣지 않는다** — 점수와 전적만으로 말한다.
 * 카드는 [이름 표시]를 켜면(기본, 12-24 오너 결정) 게임마다 대진을 **닉네임만으로** 적는다 — 「닉네임(김*수)」의 가린 실명 꼬리는 뺀다.
 * 끄면 예전처럼 점수만이다(공개된 곳에 올릴 때).
 * 글자 규칙은 화면과 같다: 세는 단위 「게임」 · 스코어 「6:4」 · 전적 「4게임 3승 1패」. 이모지는 쓰지 않는다.
 */
import { MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { formatScore, formatTally, OUTCOME_LABEL } from '@/lib/design/outcome'
import { SURFACE_LABELS } from '@/lib/design/surface'
import { gameOutcome, sessionTally, sessionWhen, type GameSession } from '@/lib/games/list'
import { findSeat, setsForSeat } from '@/lib/games/perspective'
import { formatCourt } from '@/lib/matches/court'
import { splitMemberLabel } from '@/lib/profile/mask-name'
import type { Game, GamePlayer } from '@/types'

/** 받는 사람이 들어올 주소 — 카드의 QR과 문구의 마지막 줄. **초대 토큰은 싣지 않는다**(공개된 그림에 실리면 누구나 바로 참가한다) */
export const SHARE_URL = 'https://ntrp.me'
/** 카드 아래의 두 줄 — 주소(글자)와 권하는 말 */
export const SHARE_HOST = 'ntrp.me'
export const SHARE_CTA = '나도 기록해 보기'
/** 카드 아래 홍보 띠의 소개 한 줄(12-24) — 그림만 봐도 무엇을 하는 곳인지 알게 */
export const SHARE_INTRO = '테니스 경기 기록 · 실력(NTRP) 변화 · 매칭까지'
/** 문구의 맨 아래 줄 — `https://`가 있어야 메신저가 링크로 잡는다(12-24) */
export const SHARE_BRAND_LINE = `테니스 매칭·경기 기록 ${SHARE_URL}`
/** 카드에 그리는 게임 줄의 상한 — 넘으면 「외 N게임」(1350px 안에 두 단 × 네 줄) */
export const SHARE_CARD_ROWS = 8
/** 이 줄 수까지는 한 단(넓은 줄), 넘으면 두 단 */
export const SHARE_WIDE_ROWS = 4
/** 카드의 제목 한 줄에 서는 글자 수 — 넘으면 말줄임(방 제목은 40자까지 적을 수 있다) */
const SHARE_TITLE_MAX = 22

export type ShareOutcome = 'win' | 'loss' | 'draw'
export type ShareRow = { no: number; score: string; outcome: ShareOutcome; outcomeLabel: string; /** 「내 닉네임 · 파트너 vs 상대1 · 상대2」 — 이름을 켰을 때만 */ lineup?: ShareLineup }
/** 대진 — 내 팀과 상대 팀. 넓은 줄은 한 줄(「내 팀 vs 상대 팀」), 두 단의 좁은 줄은 두 줄로 놓는다 */
export type ShareLineup = { mine: string; opp: string }
/** 대진에서 이름 하나의 상한 — 넘으면 말줄임. 좁은 줄(400px · 20px 글자)에 이름 둘과 「vs」가 서는 길이다 */
export const SHARE_NAME_MAX = 8
/** 두 단 + 이름일 때의 제목 상한 — 한 줄에 서는 길이(줄이 높아져 제목이 두 줄이면 1350px을 넘는다) */
const SHARE_TITLE_ONE_LINE = 16

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

/** 카드에 적는 이름 — 회원은 **닉네임만**(「닉네임(김*수)」의 앞), 비회원은 적은 이름 그대로 */
function shareName(player: GamePlayer, max: number): string {
    const name = player.userId ? splitMemberLabel(player.name).head.trim() || player.name : player.name
    return clip(name, max)
}

/** 내 닉네임이 없을 때 내 자리에 서는 말 */
export const SHARE_ME = '나'

/**
 * 게임의 대진 — 내 팀이 앞이다. 단식 「평우 vs 민수」 · 복식 「평우 · 영희 vs 철수 · 수진」(자리 순서).
 * 내 자리는 **내 닉네임**이다(12-24 — 「나」에서. 받는 사람에게 「나」는 누구인지 말해 주지 않는다). 닉네임이 없으면 「나」 —
 * 내 좌석의 이름에는 실명 전체가 붙어 있어(「닉네임(홍길동)」) 거기서 꺼내 쓰지 않고, 닉네임을 따로 받는다.
 */
export function shareLineup(game: Game, seat: GamePlayer, myName?: string | null): ShareLineup {
    const me = clip(myName?.trim() || SHARE_ME, SHARE_NAME_MAX)
    const side = (team: 1 | 2) => game.players.filter((p) => p.team === team).sort((a, b) => a.slot - b.slot)
    const mine = side(seat.team).filter((p) => p !== seat).map((p) => shareName(p, SHARE_NAME_MAX))
    const opp = side(seat.team === 1 ? 2 : 1).map((p) => shareName(p, SHARE_NAME_MAX))
    return { mine: [me, ...mine].join(' · '), opp: opp.join(' · ') }
}

/** 묶음의 게임마다 내 관점의 점수와 승패(1게임부터) — 내가 뛰지 않았거나 스코어가 없는 게임은 없다 */
export function sessionShareRows(session: GameSession, viewerId: string, names = false, myName?: string | null): ShareRow[] {
    return session.games.flatMap((game, i) => {
        const seat = findSeat(game, viewerId)
        const set = seat && setsForSeat(game, seat)[0]
        const outcome = gameOutcome(game, viewerId)
        if (!seat || !set || !outcome) return []
        const row: ShareRow = { no: i + 1, score: formatScore(set.me, set.opp), outcome, outcomeLabel: OUTCOME_LABEL[outcome] }
        return [names ? { ...row, lineup: shareLineup(game, seat, myName) } : row]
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
 *   테니스 매칭·경기 기록 https://ntrp.me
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

/** 카드 한 장의 글자 — 그리는 쪽(`lib/og/session-card.tsx`)은 이 값을 놓기만 한다 */
export function sessionShareCard(session: GameSession, viewerId: string, options: { names?: boolean; myName?: string | null } = {}): ShareCard {
    const rows = sessionShareRows(session, viewerId, options.names, options.myName)
    // 두 단(다섯 줄부터)에 이름까지 켜면 줄이 높다 — 제목을 한 줄로 묶어 카드 높이 안에 둔다
    const titleMax = options.names && rows.length > SHARE_WIDE_ROWS ? SHARE_TITLE_ONE_LINE : SHARE_TITLE_MAX
    const place = [formatCourt(session.courtName, session.courtNo), session.surface && SURFACE_LABELS[session.surface]].filter(Boolean).join(' · ')
    return {
        title: clip(sessionShareTitle(session), titleMax),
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
