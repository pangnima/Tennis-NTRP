// 개인 레이팅 — 내가 뛴 게임(스코어 있는 것)을 처음부터 재생해 계산한다. docs/rating.md §3.
// ELO 스칼라(elo.ts)를 쓰되, 상대 레이팅은 풀에서 굴리지 않고 게임에 적힌 NTRP 스냅샷(+fallback)을 쓴다.
//   - '나' 한 명의 레이팅 시계열만 순차 재생한다.
//   - 상대(팀) 레이팅 = 스냅샷 → 상대 회원 자가선언 ntrp → 본인 ntrp → 기본 2.5 순서로 결정.

import type { PersonalMatch, PersonalMatchWinner } from '@/types'
import {
    expectedScore,
    pickK,
    marginFactor,
    computeMatchDelta,
    DEFAULT_RATING,
    MIN_RATING,
    MAX_RATING,
    PROVISIONAL_THRESHOLD,
} from './elo'
import { nextRung, rungOf } from './tier'

export type PersonalRatingPoint = {
    matchId: string
    createdAt: string // playedAt (정렬·표시용)
    ratingBefore: number
    ratingAfter: number
    delta: number
    oppRating: number // 적용된 상대 레이팅 (디버깅/표시 선택)
    /** 이 게임 전·후에 지키던 칸(티어 × 3 + 단계) — 강등 완충 때문에 값만으로는 알 수 없다(`nextRung`) */
    rungBefore: number
    rungAfter: number
}

export type PersonalRatingSnapshot = {
    rating: number
    /** 지금 칸 — 게임이 없으면 시작 값의 칸. `users.personal_step`에 캐시한다 */
    rung: number
    matchesPlayed: number
    provisional: boolean
    history: PersonalRatingPoint[]
}

/** 회원 id → 자가선언 ntrp 조회. 값이 없거나 0 이하(미설정)면 undefined로 취급한다. */
export type OppNtrpResolver = (userId: string) => number | null | undefined

function clampRating(r: number): number {
    return Math.min(Math.max(r, MIN_RATING), MAX_RATING)
}

/** 0 이하/비정상 값은 미설정으로 간주 (mapUserRow가 미설정 ntrp를 0으로 채우므로). */
function usableNtrp(n: number | null | undefined): number | null {
    return typeof n === 'number' && n > 0 ? n : null
}

const DOUBLES_TYPES: PersonalMatch['matchType'][] = ['men_doubles', 'women_doubles', 'mixed_doubles']
function isDoublesMatch(m: PersonalMatch): boolean {
    return DOUBLES_TYPES.includes(m.matchType)
}

function avg(nums: number[]): number {
    return nums.reduce((s, n) => s + n, 0) / nums.length
}

/**
 * 한 경기의 상대(팀) 레이팅을 fallback 체인으로 결정한다.
 * ① 저장된 NTRP(복식은 상대1·2 평균) → ② 등록 상대 ntrp(복식은 상대1·2 평균) → ③ 본인 ntrp(동급 가정) → ④ 기본 2.5.
 */
export function resolveOpponentRating(
    m: PersonalMatch,
    selfNtrp: number | null,
    oppNtrpById: OppNtrpResolver,
): number {
    // ① 저장된 추정치 (복식이면 상대1·2 평균, 있는 값만)
    const storedOpps = [
        usableNtrp(m.opponentNtrp),
        isDoublesMatch(m) ? usableNtrp(m.opponent2Ntrp) : null,
    ].filter((n): n is number => n !== null)
    if (storedOpps.length > 0) return avg(storedOpps)

    // ② 등록 상대 ntrp (복식은 상대1·2 평균, 둘 중 하나만 있으면 그 값)
    const ids = [m.opponentUserId, m.opponent2UserId].filter((id): id is string => !!id)
    const known = ids
        .map((id) => usableNtrp(oppNtrpById(id)))
        .filter((n): n is number => n !== null)
    if (known.length > 0) {
        return avg(known)
    }

    // ③ 본인 ntrp (동급 가정) → ④ 기본값
    return usableNtrp(selfNtrp) ?? DEFAULT_RATING
}

/**
 * 복식에서 '내 팀' 사이드 레이팅을 결정한다(기대승률 계산용).
 * 단식은 내 현재 레이팅 그대로, 복식은 avg(내 레이팅, 파트너 강도).
 * 파트너 강도 fallback: ① 저장된 partnerNtrp → ② 파트너 회원 ntrp → ③ 내 레이팅(동급=무영향).
 */
export function resolveSelfSideRating(
    m: PersonalMatch,
    currentRating: number,
    partnerNtrpById: OppNtrpResolver,
): number {
    if (!isDoublesMatch(m)) return currentRating
    const memberNtrp = m.partnerUserId ? partnerNtrpById(m.partnerUserId) : undefined
    const partnerStrength = usableNtrp(m.partnerNtrp) ?? usableNtrp(memberNtrp) ?? currentRating
    return (currentRating + partnerStrength) / 2
}

/** 게임 winner('me'|'opponent'|'draw') → '나' 입장의 스코어(승1/패0/무0.5). 스코어 없는 게임은 `toPersonalMatch`가 이미 뺀다. */
function selfScoreOf(winner: PersonalMatchWinner): number {
    if (winner === 'me') return 1
    if (winner === 'opponent') return 0
    return 0.5
}

/**
 * 개인 경기들을 시간순으로 재생해 '나'의 레이팅 시계열을 산출한다.
 * 결정적: 동일 입력 → 동일 스냅샷. fetch는 played_at desc이므로 내부에서 asc 재정렬한다.
 *
 * @param matches 본인 관점의 게임(`toPersonalMatches` 산출 — 게임 1건 = 스코어 하나 + winner). 정렬 무관 — 내부에서 (playedAt, playedTime, createdAt, id) asc 재정렬
 * @param selfNtrp 본인 자가선언 ntrp (시작 레이팅 + fallback③). 0/null이면 기본 2.5에서 시작.
 * @param oppNtrpById 회원 ntrp 조회기 (fallback②)
 */
export function replayPersonalRatings(
    matches: PersonalMatch[],
    selfNtrp: number | null,
    oppNtrpById: OppNtrpResolver,
): PersonalRatingSnapshot {
    const start = usableNtrp(selfNtrp) ?? DEFAULT_RATING

    // 시간순(과거→최신) 정렬. 같은 일시의 게임(한 번에 저장한 여러 게임)은 저장 순서(createdAt — 0106의
    // clock_timestamp라 한 트랜잭션 안에서도 줄 순서대로 다르다)로, 그래도 같으면 id로 안정 정렬해 결정성을 보장한다.
    const sorted = [...matches].sort((a, b) => {
        const d = a.playedAt.localeCompare(b.playedAt)
        if (d !== 0) return d
        const t = (a.playedTime ?? '').localeCompare(b.playedTime ?? '')
        if (t !== 0) return t
        const c = (a.createdAt ?? '').localeCompare(b.createdAt ?? '')
        if (c !== 0) return c
        return a.id.localeCompare(b.id)
    })

    let rating = start
    let rung = rungOf(start)
    let matchesPlayed = 0
    const history: PersonalRatingPoint[] = []

    for (const m of sorted) {
        if (!m.winner) continue  // 결과 미확정은 레이팅에 반영하지 않는다 (`toPersonalMatch`가 이미 빼지만 이중 방어)
        const oppRating = resolveOpponentRating(m, selfNtrp, oppNtrpById)
        const selfScore = selfScoreOf(m.winner)
        // marginFactor는 {team1, team2} 세트 형식을 받는다 — 나=team1, 상대=team2로 매핑.
        const sets = m.setScores.map((s) => ({ team1: s.me, team2: s.opp }))
        const winnerSide = m.winner === 'me' ? 'team1' : m.winner === 'opponent' ? 'team2' : 'draw'
        const margin = marginFactor(sets, winnerSide)
        const k = pickK(matchesPlayed)

        const before = rating
        // 복식은 파트너 강도를 블렌드한 '내 팀' 사이드 레이팅으로 기대승률을 계산한다.
        // delta는 팀이 아니라 내 개인 레이팅(before)에 적용한다.
        const selfSide = resolveSelfSideRating(m, before, oppNtrpById)
        const delta = computeMatchDelta({ selfRating: selfSide, oppRating, selfScore, k, margin })
        const after = clampRating(before + delta)

        const rungBefore = rung
        rung = nextRung(rungBefore, after)
        rating = after
        matchesPlayed += 1
        history.push({
            matchId: m.id,
            createdAt: m.playedAt,
            ratingBefore: before,
            ratingAfter: after,
            delta: after - before,
            oppRating,
            rungBefore,
            rungAfter: rung,
        })
    }

    return {
        rating,
        rung,
        matchesPlayed,
        provisional: matchesPlayed < PROVISIONAL_THRESHOLD,
        history,
    }
}

// expectedScore는 직접 쓰지 않지만 테스트/디버깅 편의를 위해 재노출.
export { expectedScore }
