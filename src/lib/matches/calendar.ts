/**
 * 홈의 「내 일정」 달력 재료(순수) — 날짜마다 그날의 내 매칭(예정 / 지난)과 친 게임의 전적.
 *
 * 표시는 둘뿐이다(오너 결정 12-11 — 달력은 「그날 어떤 일정이 있는지」만 말한다): **매칭 예정**(아직 끝나지 않은 내 매칭)과
 * **친 날**(스코어가 있는 게임 · 지난 내 매칭). 개수·승패로 진하기를 바꾸지 않는다.
 * 주는 **일요일에 시작**하고(일~토, 오너 요청 12-11) 일요일과 공휴일은 빨간날이다(`holidays.ts`의 표).
 * 날짜는 'YYYY-MM-DD' 달력 값이라 UTC로만 센다(`date-utils` — 로컬 `new Date('YYYY-MM-DD')`는 시간대에 따라 하루 밀린다).
 */
import { formatUTC, isValidDate, parseUTC } from '@/lib/analytics/date-utils'
import { gameOutcome, type Tally } from '@/lib/games/list'
import { formatCourt } from '@/lib/matches/court'
import { holidayName } from '@/lib/matches/holidays'
import { displayMatchTitle } from '@/lib/matches/title'
import { formatMatchHours, matchEndAt } from '@/lib/matches/when'
import type { Game, TennisMatch } from '@/types'

/** 달력의 매칭 한 줄 — 클라이언트로 넘기는 값이라 화면에 필요한 것만 싣는다 */
export type CalendarMatch = { id: string; title: string; hours: string; court: string }

export type CalendarDay = { upcoming: CalendarMatch[]; past: CalendarMatch[]; tally: Tally | null }

export type CalendarMonth = { year: number; month: number }

type MatchInput = Pick<TennisMatch, 'id' | 'title' | 'matchType' | 'playedAt' | 'playedTime' | 'durationMinutes' | 'courtName' | 'courtNo'>

/** 달력의 요일 줄 — 일~토(통계의 `WEEKDAY_LABELS`는 월~일이라 따로 둔다) */
export const CALENDAR_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const

/** 빨간날 — 일요일이거나 공휴일(토요일은 아니다) */
export function isRedDay(dateStr: string): boolean {
    return parseUTC(dateStr).getUTCDay() === 0 || holidayName(dateStr) !== null
}

/** 'YYYY-MM-DD' → 그 달 */
export function monthOf(dateStr: string): CalendarMonth {
    return { year: Number(dateStr.slice(0, 4)), month: Number(dateStr.slice(5, 7)) }
}

/** 달 넘기기 — 연도 경계를 넘는다(12월 + 1 = 다음 해 1월) */
export function shiftMonth({ year, month }: CalendarMonth, delta: number): CalendarMonth {
    const index = year * 12 + (month - 1) + delta
    return { year: Math.floor(index / 12), month: (index % 12 + 12) % 12 + 1 }
}

/**
 * 그 달을 덮는 주 단위 날짜 표 — **일요일 시작**(`CALENDAR_WEEKDAYS`와 같은 순서). 앞뒤는 이웃 달의 날짜로 채운다
 * (칸의 날짜가 그 달인지는 화면이 `monthOf`로 가른다).
 */
export function monthGrid({ year, month }: CalendarMonth): string[][] {
    const first = new Date(Date.UTC(year, month - 1, 1))
    const lead = first.getUTCDay()
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
    const weeks = Math.ceil((lead + daysInMonth) / 7)
    return Array.from({ length: weeks }, (_, w) =>
        Array.from({ length: 7 }, (_, d) => formatUTC(new Date(Date.UTC(year, month - 1, 1 - lead + w * 7 + d)))),
    )
}

/** '2026-12-14' → '12월 14일 (일)' — 고른 날의 제목 */
export function formatCalendarDay(dateStr: string): string {
    const d = parseUTC(dateStr)
    return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${CALENDAR_WEEKDAYS[d.getUTCDay()]})`
}

function emptyDay(): CalendarDay {
    return { upcoming: [], past: [], tally: null }
}

/**
 * 날짜 → 그날의 일정. 매칭의 예정/지난은 **종료 시각**으로 가른다(`splitMatchesByEnd`와 같은 기준 — 진행 중인 경기는 예정 쪽).
 * 게임은 **스코어가 있는 것만** 센다(대진만 짠 예정 게임은 「친 날」이 아니다). 자정을 넘기는 경기도 시작한 날에 둔다.
 */
export function buildCalendarDays(matches: MatchInput[], games: Game[], viewerId: string, now: Date = new Date()): Record<string, CalendarDay> {
    const days: Record<string, CalendarDay> = {}
    const dayOf = (date: string) => (days[date] ??= emptyDay())

    const sorted = [...matches].sort((a, b) => `${a.playedAt} ${a.playedTime ?? ''}`.localeCompare(`${b.playedAt} ${b.playedTime ?? ''}`))
    for (const m of sorted) {
        if (!isValidDate(m.playedAt)) continue
        const line: CalendarMatch = {
            id: m.id,
            title: displayMatchTitle(m),
            hours: formatMatchHours(m.playedTime, m.durationMinutes),
            court: formatCourt(m.courtName, m.courtNo),
        }
        const ended = matchEndAt(m).getTime() <= now.getTime()
        dayOf(m.playedAt)[ended ? 'past' : 'upcoming'].push(line)
    }

    for (const g of games) {
        if (!isValidDate(g.playedAt)) continue
        const outcome = gameOutcome(g, viewerId)
        if (!outcome) continue
        const day = dayOf(g.playedAt)
        const t = (day.tally ??= { games: 0, wins: 0, losses: 0, draws: 0 })
        t.games++
        if (outcome === 'win') t.wins++
        else if (outcome === 'loss') t.losses++
        else t.draws++
    }
    return days
}

/** 그날의 표시 — 화면의 점과 읽어 주는 말이 같은 술어를 읽는다 */
export function dayMarks(day: CalendarDay | undefined): { upcoming: boolean; played: boolean } {
    return { upcoming: !!day && day.upcoming.length > 0, played: !!day && (day.past.length > 0 || day.tally !== null) }
}

/** 칸을 읽어 주는 말 — 「매칭 예정 1건, 3게임」. 일정이 없으면 빈 문자열 */
export function dayAriaSummary(day: CalendarDay | undefined): string {
    if (!day) return ''
    return [
        day.upcoming.length > 0 ? `매칭 예정 ${day.upcoming.length}건` : null,
        day.past.length > 0 ? `지난 매칭 ${day.past.length}건` : null,
        day.tally ? `${day.tally.games}게임` : null,
    ].filter(Boolean).join(', ')
}
