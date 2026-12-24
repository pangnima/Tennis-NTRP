/**
 * 기록이 0건인 회원에게 보이는 **예시 조각**의 재료 — 실제 화면 컴포넌트를 이 값으로 그린다(`ExampleFrame`).
 * 「오늘」에서 거꾸로 센 날짜라 히트맵(최근 4주)·「n일 전」이 언제나 채워진다 — 로그인 뒤 화면은 요청마다 그리므로 오늘을 써도 된다
 * (정적으로 굽는 랜딩의 고정 날짜 더미는 `lib/guide/fixtures.ts`).
 *
 * 값은 통계 카드가 비지 않게 맞췄다(`sample-games.test.ts`가 지킨다):
 *   · 박도윤과 단식 6게임 3승 3패 → 라이벌 · 이서진·한지우와 복식 3게임 이상 → 파트너 케미
 *   · 최근 10게임 7승 3패 → 「최근 상승세」 · 하드 승률 55% 이상 → 강세 · 클레이 4게임 1승 → 약세
 */
import type { CourtSurface, Game, GamePlayer, MatchType, TennisMatch, User } from '@/types'

export const SAMPLE_VIEWER_ID = 'sample-me'

type Person = { id: string; name: string; ntrp: number; hand: 'right' | 'left' }

const P = {
    me: { id: SAMPLE_VIEWER_ID, name: '나', ntrp: 2.5, hand: 'right' },
    doyun: { id: 'sample-doyun', name: '박도윤', ntrp: 2.5, hand: 'right' },
    minjae: { id: 'sample-minjae', name: '최민재', ntrp: 3.0, hand: 'left' },
    hajun: { id: 'sample-hajun', name: '정하준', ntrp: 2.0, hand: 'right' },
    seojin: { id: 'sample-seojin', name: '이서진', ntrp: 2.5, hand: 'right' },
    jiwoo: { id: 'sample-jiwoo', name: '한지우', ntrp: 3.0, hand: 'left' },
    taeo: { id: 'sample-taeo', name: '김태오', ntrp: 2.5, hand: 'right' },
    siwoo: { id: 'sample-siwoo', name: '윤시우', ntrp: 3.0, hand: 'right' },
} as const satisfies Record<string, Person>

function toUser(p: Person): User {
    return {
        id: p.id, name: p.name, nickname: p.name, role: 'member', gender: 'male', dominantHand: p.hand, ntrp: p.ntrp,
        tennisStartDate: '2024-01-01', createdAt: '2026-01-01T00:00:00Z', statsHidden: false, messageOpen: true, friendOpen: true,
    }
}

/** 예시의 '나' — 가입 NTRP 2.5에서 출발한 남자 회원 */
export const SAMPLE_ME: User = toUser(P.me)

/** 상대·파트너 — 통계 카드가 이름·NTRP·손잡이를 여기서 읽는다 */
export const SAMPLE_USER_MAP: Map<string, User> = new Map(
    [P.doyun, P.minjae, P.hajun, P.seojin, P.jiwoo, P.taeo, P.siwoo].map((p) => [p.id, toUser(p)]),
)

type Score = readonly [number, number]
type Session = {
    daysAgo: number
    time: string
    court: string
    surface: CourtSurface
    /** 단식 = 상대 한 명 · 복식 = 파트너 + 상대 둘 */
    partner?: Person
    opponents: readonly Person[]
    /** 있으면 매칭 게임(방 제목) — 없으면 직접 기록 */
    matchTitle?: string
    scores: readonly Score[]
}

/** 최신순 — 24게임 16승 8패 */
const SESSIONS: readonly Session[] = [
    { daysAgo: 2, time: '20:00', court: '올림픽공원', surface: 'hard', partner: P.seojin, opponents: [P.taeo, P.siwoo], matchTitle: '퇴근 후 남복', scores: [[6, 4], [6, 3], [7, 5]] },
    { daysAgo: 5, time: '09:00', court: '양재 시민의숲', surface: 'hard', opponents: [P.doyun], scores: [[6, 4], [7, 5], [3, 6]] },
    { daysAgo: 9, time: '19:00', court: '장충 테니스장', surface: 'clay', opponents: [P.minjae], scores: [[4, 6], [6, 4]] },
    { daysAgo: 13, time: '10:00', court: '올림픽공원', surface: 'hard', partner: P.jiwoo, opponents: [P.taeo, P.siwoo], matchTitle: '오전 남복 모임', scores: [[6, 2], [6, 4], [5, 7]] },
    { daysAgo: 17, time: '20:00', court: '양재 시민의숲', surface: 'hard', opponents: [P.hajun], scores: [[6, 1], [6, 3]] },
    { daysAgo: 24, time: '08:00', court: '장충 테니스장', surface: 'clay', opponents: [P.minjae], scores: [[3, 6], [2, 6]] },
    { daysAgo: 31, time: '20:00', court: '올림픽공원', surface: 'hard', partner: P.seojin, opponents: [P.taeo, P.siwoo], matchTitle: '퇴근 후 남복', scores: [[6, 4], [3, 6], [7, 6]] },
    { daysAgo: 40, time: '09:00', court: '양재 시민의숲', surface: 'hard', opponents: [P.doyun], scores: [[4, 6], [6, 3], [5, 7]] },
    { daysAgo: 52, time: '19:00', court: '양재 시민의숲', surface: 'hard', opponents: [P.hajun], scores: [[6, 2], [6, 4]] },
    { daysAgo: 63, time: '10:00', court: '올림픽공원', surface: 'hard', opponents: [P.minjae], scores: [[7, 5]] },
]

/** 'YYYY-MM-DD'에서 n일 전 — 달력 값이라 UTC로만 센다(시간대에 따라 하루가 밀리지 않게) */
function daysBefore(today: string, n: number): string {
    const [y, m, d] = today.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10)
}

const seat = (p: Person, team: 1 | 2, slot: 1 | 2): GamePlayer => ({ team, slot, userId: p.id, name: p.name, hand: p.hand, ntrp: p.ntrp })

function sessionGames(s: Session, index: number, today: string): Game[] {
    const playedAt = daysBefore(today, s.daysAgo)
    const matchType: MatchType = s.partner ? 'men_doubles' : 'singles'
    const players = s.partner
        ? [seat(P.me, 1, 1), seat(s.partner, 1, 2), seat(s.opponents[0], 2, 1), seat(s.opponents[1], 2, 2)]
        : [seat(P.me, 1, 1), seat(s.opponents[0], 2, 1)]
    return s.scores.map(([t1, t2], i) => ({
        id: `sample-game-${index}-${i}`, matchId: s.matchTitle ? `sample-match-${index}` : undefined, createdBy: SAMPLE_VIEWER_ID,
        matchType, playedAt, playedTime: s.time, durationMinutes: 120, surface: s.surface, courtName: s.court,
        sets: [s.partner ? { t1, t2, t1Ad: 2 as const, t2Ad: 2 as const } : { t1, t2 }],
        players, locked: true, createdAt: `${playedAt}T12:00:0${i}Z`,
    }))
}

/** 예시 게임 — 최신순(화면이 읽는 `fetchUserGames`와 같은 순서) */
export function buildSampleGames(today: string): Game[] {
    return SESSIONS.flatMap((s, index) => sessionGames(s, index, today).reverse())
}

/** 예시 게임이 속한 매칭(방 제목·일시) — 경기 결과의 묶음 머리가 읽는다 */
export function buildSampleMatches(today: string): Map<string, TennisMatch> {
    const matches = SESSIONS.flatMap((s, index): TennisMatch[] => {
        if (!s.matchTitle || !s.partner) return []
        const playedAt = daysBefore(today, s.daysAgo)
        return [{
            id: `sample-match-${index}`, hostId: s.partner.id, title: s.matchTitle, matchType: 'men_doubles', playedAt, playedTime: s.time,
            durationMinutes: 120, surface: s.surface, courtName: s.court, capacity: 4, isListed: true,
            confirmedAt: `${playedAt}T15:00:00Z`, createdAt: `${playedAt}T00:00:00Z`,
        }]
    })
    return new Map(matches.map((m) => [m.id, m]))
}
