/**
 * **나에게 맞는 매칭**(12-23) — 열려 있는 공개 매칭이 내 실력 · 내가 치던 시간 · 내가 치던 코트와 맞는지 세 신호로 본다(순수 함수).
 * 새 상태가 아니다 — 저장하지 않고 그때그때 계산하며, 화면에는 **까닭을 말하는 칩**(「실력·시간 맞음」)으로만 선다.
 *   · 실력: 참가 회원의 공개 NTRP 평균과 내 NTRP의 차가 0.5 이하(참가자의 값을 하나도 모르면 신호 없음)
 *   · 시간: 내 최근 90일 게임을 「평일/주말 × 아침/오후/저녁」 여섯 칸으로 세어, 2게임 이상인 위 두 칸에 드는 일정
 *   · 코트: 내 최근 90일 게임의 코트(같은 코트 판정 `courtKey`) 위 셋에 드는 코트
 * **세는 단위는 게임**이다(오너 결정 12-23 — 하루에 여러 게임을 쳐도 있는 그대로 센다. 날 단위로 접거나 상한을 두지 않는다).
 * 신호가 둘 이상 맞을 때만 칩을 단다(`FIT_MIN_SCORE`) — 하나만 맞는 매칭까지 달면 목록이 칩으로 덮인다.
 * **친구가 연 매칭**(0144, 12-24)은 그것만으로 칩이 선다(「친구 매칭」) — 세 신호와 달리 내 버릇이 아니라 사실이라, 최근에 친 게임이 없어도 말한다.
 * **친구가 참가한 매칭**도 같다(「친구 참가」) — 호스트가 친구면 「친구 매칭」이 먼저다(한 칩에 둘을 말하지 않는다).
 * **내 클럽의 매칭**(0152)도 그것만으로 칩이 선다(「클럽 매칭」) — 친구 신호와 겹치면 클럽이 먼저다.
 */
import { courtKey } from '@/lib/matches/court'
import { isRecruitmentClosed } from '@/lib/matches/when'

export type FitReason = 'skill' | 'time' | 'court'
/** `friend` = 내 친구가 열었다(`host`) · 참가했다(`member`)(0144). 점수에는 신호 둘만큼(`FIT_MIN_SCORE`) 더해져 있다 — 적합순에서 같은 신호 수의 매칭보다 앞선다 */
export type FriendTie = 'host' | 'member'
/** `club` = 내 클럽의 매칭이다(0152). 친구 신호와 같은 무게다 — 둘이 겹쳐도 한 번만 더한다 */
export type MatchFit = { score: number; reasons: FitReason[]; friend?: FriendTie; club?: true }
export type FitProfile = { ntrp: number | null; buckets: string[]; courts: string[] }
export type FitSignals = {
    memberNtrps: number[]; playedAt: string; playedTime?: string; courtName?: string
    hostIsFriend?: boolean; friendJoined?: boolean
    /** 꼬리표가 내 클럽인 매칭(0152) */
    clubMatch?: boolean
}
/** 최근에 친 게임이 없는 회원의 프로필 — 세 신호는 만들지 않고 친구 신호만 본다 */
export const EMPTY_FIT_PROFILE: FitProfile = { ntrp: null, buckets: [], courts: [] }
/** 프로필의 재료 — 스코어가 들어간 내 게임(예정 게임은 친 것이 아니다) */
export type FitGame = { playedAt: string; playedTime?: string; courtName?: string }

export const FIT_MIN_SCORE = 2
export const FIT_WINDOW_DAYS = 90
const SKILL_GAP = 0.5
const BUCKET_MIN_GAMES = 2
const BUCKET_TOP = 2
const COURT_TOP = 3
const REASON_ORDER: FitReason[] = ['skill', 'time', 'court']
const REASON_WORD: Record<FitReason, string> = { skill: '실력', time: '시간', court: '코트' }
const FRIEND_WORD: Record<FriendTie, string> = { host: '친구 매칭', member: '친구 참가' }
const CLUB_WORD = '클럽 매칭'

/** 'YYYY-MM-DD'에서 며칠 옮긴 날 */
function shiftDay(iso: string, days: number): string {
    const d = new Date(`${iso}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + days)
    return d.toISOString().slice(0, 10)
}

/** 창의 첫날 — 이날부터 오늘까지(포함)가 최근 90일이다 */
export const fitWindowStart = (today: string) => shiftDay(today, -FIT_WINDOW_DAYS)

/** 일정의 칸 — 「weekend:evening」. 시각을 모르면 null(시간 신호를 만들지 않는다) */
export function timeBucket(playedAt: string, playedTime?: string): string | null {
    const hour = playedTime ? Number(playedTime.slice(0, 2)) : NaN
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null
    const day = new Date(`${playedAt}T00:00:00Z`).getUTCDay()
    if (Number.isNaN(day)) return null
    const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
    return `${day === 0 || day === 6 ? 'weekend' : 'weekday'}:${part}`
}

/** 많은 순 → 같으면 키 순(결과가 흔들리지 않게) */
function topKeys(counts: Map<string, number>, top: number, min = 1): string[] {
    return [...counts].filter(([, n]) => n >= min).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, top).map(([k]) => k)
}

/** 내 프로필 — 최근 90일에 친 게임이 하나도 없으면 null(맞출 재료가 없다 — 화면은 칩도 정렬도 그리지 않는다) */
export function buildFitProfile(games: FitGame[], ntrp: number | null | undefined, today: string): FitProfile | null {
    const from = fitWindowStart(today)
    const recent = games.filter((g) => g.playedAt >= from && g.playedAt <= today)
    if (recent.length === 0) return null
    const buckets = new Map<string, number>()
    const courts = new Map<string, number>()
    for (const g of recent) {
        const bucket = timeBucket(g.playedAt, g.playedTime)
        if (bucket) buckets.set(bucket, (buckets.get(bucket) ?? 0) + 1)
        const court = g.courtName ? courtKey(g.courtName) : ''
        if (court) courts.set(court, (courts.get(court) ?? 0) + 1)
    }
    return {
        ntrp: ntrp != null && ntrp > 0 ? ntrp : null,
        buckets: topKeys(buckets, BUCKET_TOP, BUCKET_MIN_GAMES),
        courts: topKeys(courts, COURT_TOP),
    }
}

export function matchFit(signals: FitSignals, profile: FitProfile): MatchFit {
    const reasons: FitReason[] = []
    if (profile.ntrp != null && signals.memberNtrps.length > 0) {
        const avg = signals.memberNtrps.reduce((sum, n) => sum + n, 0) / signals.memberNtrps.length
        // 0.1 단위 값의 뺄셈이라 경계(딱 0.5)가 부동소수 오차로 빠지지 않게 여유를 둔다
        if (Math.abs(avg - profile.ntrp) <= SKILL_GAP + 1e-9) reasons.push('skill')
    }
    const bucket = timeBucket(signals.playedAt, signals.playedTime)
    if (bucket && profile.buckets.includes(bucket)) reasons.push('time')
    if (signals.courtName && profile.courts.includes(courtKey(signals.courtName))) reasons.push('court')
    const friend: FriendTie | null = signals.hostIsFriend ? 'host' : signals.friendJoined ? 'member' : null
    if (!friend && !signals.clubMatch) return { score: reasons.length, reasons }
    return { score: reasons.length + FIT_MIN_SCORE, reasons, ...(friend ? { friend } : {}), ...(signals.clubMatch ? { club: true as const } : {}) }
}

export const isFit = (fit: MatchFit | undefined): fit is MatchFit => !!fit && fit.score >= FIT_MIN_SCORE

/**
 * 칩의 글자 — 까닭을 말한다: 「실력·시간 맞음」 · 「실력·시간·코트 맞음」 · 내 클럽의 매칭이면 「클럽 매칭」 ·
 * 친구가 열었으면 「친구 매칭」 · 참가했으면 「친구 참가」(뒤에 「 · 실력·시간 맞음」). 사이는 하나만 말한다(클럽 → 친구)
 */
export function fitLabel(fit: MatchFit): string {
    const words = REASON_ORDER.filter((r) => fit.reasons.includes(r)).map((r) => REASON_WORD[r])
    const matched = words.length > 0 ? `${words.join('·')} 맞음` : ''
    const tie = fit.club ? CLUB_WORD : fit.friend ? FRIEND_WORD[fit.friend] : ''
    return [tie, matched].filter(Boolean).join(' · ')
}

type Candidate = {
    hosted: boolean; joined: boolean; applied: boolean; isListed: boolean; memberCount: number | null; capacity: number
    playedAt: string; playedTime?: string; confirmedAt?: string; closedAt?: string
}

/**
 * 맞춰 볼 매칭인가 — **내가 새로 들어갈 수 있는 공개 매칭**만: 내가 호스트 · 참가 · 신청 중이 아니고, 공개이며,
 * 모집이 열려 있다(확정 전 · 마감 아님 · 시작 전 · 정원 여유 — `isRecruitmentClosed`와 같은 판정).
 */
export function isFitCandidate(m: Candidate, now: Date = new Date()): boolean {
    if (m.hosted || m.joined || m.applied || !m.isListed) return false
    return !isRecruitmentClosed(m, now, m.memberCount)
}

/** 적합순 — 맞는 신호가 많은 순 → 임박한 순(날짜 → 시각). 받은 배열은 그대로 둔다 */
export function sortByFit<T extends { id: string; playedAt: string; playedTime?: string }>(matches: T[], fits: ReadonlyMap<string, MatchFit>): T[] {
    const when = (m: T) => `${m.playedAt} ${m.playedTime ?? ''}`
    return [...matches].sort((a, b) => (fits.get(b.id)?.score ?? 0) - (fits.get(a.id)?.score ?? 0) || when(a).localeCompare(when(b)))
}
