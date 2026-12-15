/**
 * 「치는 중」 — 「게임 기록하기」(`/record`)가 지금 기록할 곳을 고르는 규칙(순수, vitest). 12-14 오너 결정.
 *
 * 고르는 순서: ① **지금 치는 매칭**(내가 참가 · 확정 전 · 범위 안) → 그 매칭의 기록 화면 ② **오늘 적던 직접 기록 자리**(범위 안) →
 * 그 자리에 이어 적는 폼 ③ 둘 다 없으면 빈 폼. `?mode=new`는 ①②를 건너뛴다(하단 탭 가운데 시트의 「개인 기록 등록」).
 * 범위 = **시작 30분 전 ~ 종료 1시간 30분 뒤**. 종료 = 시작 + 길이(직접 기록에 길이가 없으면 기본 2시간), 시각을 모르면 그날 전체.
 * 「이어 적기」는 새 개념이 아니다 — 같은 날짜·시각·코트·종목으로 저장하면 같은 묶음(`sessionKey`)에 붙는 것을 폼이 미리 채워 줄 뿐이다.
 */
import { guestKey, type PoolPlayer } from '@/lib/games/board'
import { seatCount } from '@/lib/games/input'
import { sessionKey } from '@/lib/games/list'
import { DEFAULT_DURATION_MINUTES, matchEndAt } from '@/lib/matches/when'
import type { CourtSurface, Game, MatchType } from '@/types'

export const LIVE_LEAD_MINUTES = 30
export const LIVE_TAIL_MINUTES = 90

type LiveWhen = { playedAt: string; playedTime?: string; durationMinutes?: number }

/** 시작 시각(KST) — 시각을 모르면 그날 0시(`matchStartAt`은 신청 마감용이라 그날 끝을 돌려준다) */
function startOf(w: LiveWhen): number {
    return new Date(`${w.playedAt}T${w.playedTime?.slice(0, 5) ?? '00:00'}:00+09:00`).getTime()
}

function endOf(w: LiveWhen): number {
    return matchEndAt({ playedAt: w.playedAt, playedTime: w.playedTime, durationMinutes: w.durationMinutes ?? DEFAULT_DURATION_MINUTES }).getTime()
}

/** 지금이 범위 안인가 — 시작 30분 전부터 종료 1시간 30분 뒤까지(양끝 포함) */
export function isLiveNow(w: LiveWhen, now: Date = new Date()): boolean {
    const t = now.getTime()
    return t >= startOf(w) - LIVE_LEAD_MINUTES * 60_000 && t <= endOf(w) + LIVE_TAIL_MINUTES * 60_000
}

/**
 * 지금 치는 매칭 — 확정 전이고 범위 안인 것. 둘 이상이면 **가장 최근에 시작한 것**, 시작한 것이 없으면 곧 시작할 것.
 * `matches`는 내가 참가한 매칭이어야 한다(조회가 좁힌다 — `fetchMyMatchesAround`).
 */
export function pickLiveMatch<T extends LiveWhen & { confirmedAt?: string }>(matches: T[], now: Date = new Date()): T | null {
    const live = matches.filter((m) => !m.confirmedAt && isLiveNow(m, now))
    const started = live.filter((m) => startOf(m) <= now.getTime()).sort((a, b) => startOf(b) - startOf(a))
    return started[0] ?? [...live].sort((a, b) => startOf(a) - startOf(b))[0] ?? null
}

/**
 * 오늘 적던 직접 기록 자리 — 매칭 없는 게임 중 **가장 최근에 적은** 범위 안의 게임과, 그 게임과 같은 묶음의 게임들(1게임부터).
 * `games`는 내가 뛴 게임이다 — 다른 참가자가 적은 게임도 같은 자리로 이어진다.
 */
export function pickLiveSession(games: Game[], now: Date = new Date()): Game[] | null {
    const direct = games.filter((g) => !g.matchId)
    const latest = direct.filter((g) => isLiveNow(g, now)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    if (!latest) return null
    const key = sessionKey(latest)
    return direct.filter((g) => sessionKey(g) === key).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

/** 이어 적는 폼의 초기값 — 경기 정보 · 참가자 풀(나 제외) · 직전 게임의 자리 · 지금까지 적은 게임 수 */
export type ContinueDefaults = {
    matchType: MatchType
    playedAt: string
    playedTime: string
    duration?: number
    surface: CourtSurface | ''
    courtName: string
    courtNo: string
    members: PoolPlayer[]
    guests: PoolPlayer[]
    slots: (string | null)[]
    count: number
}

/**
 * 묶음(1게임부터) → 폼의 초기값. 탈퇴한 회원은 새 게임에 넣을 수 없어 풀에서 빼고, 그 사람이 앉았던 자리는 비운다.
 * 자리 순서는 보드와 같다(복식 [팀1 포, 팀1 백, 팀2 포, 팀2 백] — 첫 slot이 애드로 저장된 팀은 두 자리를 바꾼다).
 */
export function continueDefaults(session: Game[], viewerId: string): ContinueDefaults {
    const last = session[session.length - 1]
    const pool = new Map<string, PoolPlayer>()
    for (const p of session.flatMap((g) => g.players)) {
        const key = p.userId ?? guestKey(p.name)
        if (p.deleted || key === viewerId || pool.has(key)) continue
        pool.set(key, { key, userId: p.userId, name: p.name, ntrp: p.ntrp, hand: p.hand, gender: p.gender, isMember: !!p.userId })
    }
    const size = seatCount(last.matchType)
    const slots: (string | null)[] = Array(size).fill(null)
    for (const p of last.players) {
        const key = p.userId ?? guestKey(p.name)
        const index = (p.team - 1) * (size / 2) + (p.slot - 1)
        if (index < size && (key === viewerId || pool.has(key))) slots[index] = key
    }
    if (size === 4 && last.sets[0]?.t1Ad === 1) [slots[0], slots[1]] = [slots[1], slots[0]]
    if (size === 4 && last.sets[0]?.t2Ad === 1) [slots[2], slots[3]] = [slots[3], slots[2]]
    const people = [...pool.values()]
    return {
        matchType: last.matchType, playedAt: last.playedAt, playedTime: last.playedTime?.slice(0, 5) ?? '', duration: last.durationMinutes,
        surface: last.surface ?? '', courtName: last.courtName ?? '', courtNo: last.courtNo ?? '',
        members: people.filter((p) => p.isMember), guests: people.filter((p) => !p.isMember), slots, count: session.length,
    }
}

export type RecordMode = 'auto' | 'new'

/** 주소의 `?mode=` — `new`만 뜻이 있다(빈 폼). 모르는 값은 `auto` */
export function parseRecordMode(value?: string): RecordMode {
    return value === 'new' ? 'new' : 'auto'
}
