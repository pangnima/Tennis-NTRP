import { formatDayWithWeekday, todayIsoKst } from '@/lib/format'
import { MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { CAPACITY_MAX, CAPACITY_MIN, COURT_FEE_MAX } from '@/lib/matches/fee'
import { validateMatchTitle } from '@/lib/matches/title'
import type { CourtSurface, MatchType } from '@/types'

import { CLUBS_PATH } from './club'

/**
 * **클럽 정기 모임**(0160, 오너 결정 12-25) — 「매주 화요일 20시, 같은 코트」처럼 되풀이되는 클럽 매칭의 틀.
 * 틀은 매칭 만들기 폼의 **기본값**일 뿐이다: 매칭을 저절로 만들지 않고(크론 없음), 클럽장 · 운영진이
 * [이번 주 매칭 만들기]를 누르면 이 값이 채워진 폼이 열린다. 만드는 문은 그대로 클럽 매칭(`create_club_match`)이다.
 * 지금은 클럽당 하나다(주 2~3회 모이는 클럽은 이후 — DB는 `id` PK라 유니크 인덱스만 걷으면 된다).
 */
export type ClubRecurring = {
    id: string
    clubId: string
    /** 0 = 일요일 … 6 = 토요일(`Date.getDay()`와 같다) */
    weekday: number
    /** 'HH:MM' */
    startTime: string
    durationMinutes: number
    matchType: MatchType
    surface: CourtSurface
    courtName: string
    courtNo: string | null
    capacity: number
    courtFee: number | null
    title: string
    notes: string | null
}

/** 저장할 때 보내는 값 — 틀에서 id · 클럽을 뺀 것 */
export type ClubRecurringInput = Omit<ClubRecurring, 'id' | 'clubId'>

const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'] as const

/** 요일 셀렉트 — 월요일부터(한 주는 월~일로 읽는다). 값은 문자열 '0'~'6' */
export const WEEKDAY_OPTIONS: { value: string; label: string }[] = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: String(d), label: `매주 ${WEEKDAY_NAMES[d]}요일` }))

export function parseWeekday(raw: string | number | null | undefined): number | null {
    const n = typeof raw === 'number' ? raw : raw != null && /^[0-6]$/.test(raw) ? Number(raw) : Number.NaN
    return Number.isInteger(n) && n >= 0 && n <= 6 ? n : null
}

export const RECURRING_NOTES_MAX = 500

/** 폼에서 먼저 보는 검사 — DB(`save_club_recurring`)의 거울. 없으면 null */
export function recurringInputError(input: ClubRecurringInput): string | null {
    if (parseWeekday(input.weekday) === null) return '요일을 골라 주세요.'
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.startTime)) return '시작 시각을 골라 주세요.'
    if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 30 || input.durationMinutes > 720) return '종료 시각을 골라 주세요.'
    if (!input.surface) return '코트 표면을 골라 주세요.'
    if (!input.courtName.trim()) return '코트명을 적어 주세요.'
    if (!Number.isInteger(input.capacity) || input.capacity < CAPACITY_MIN || input.capacity > CAPACITY_MAX) return `인원은 ${CAPACITY_MIN}~${CAPACITY_MAX}명으로 정해 주세요.`
    if (input.courtFee != null && (input.courtFee < 0 || input.courtFee > COURT_FEE_MAX)) return '코트 비용은 0~1,000만 원으로 적어 주세요.'
    if ((input.notes ?? '').trim().length > RECURRING_NOTES_MAX) return `메모는 ${RECURRING_NOTES_MAX}자까지 적을 수 있습니다.`
    return validateMatchTitle(input.title)
}

/** 한국 시각의 요일(0~6)과 「지금 몇 분째인가」 — 서버가 어느 시간대에서 돌든 같다 */
function kstNow(now: Date): { iso: string; weekday: number; minutes: number } {
    const iso = todayIsoKst(now)
    const shifted = new Date(now.getTime() + 9 * 60 * 60 * 1000)
    return { iso, weekday: new Date(`${iso}T00:00:00Z`).getUTCDay(), minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes() }
}

/**
 * 다음 모임의 날짜 'YYYY-MM-DD'(한국 시각) — **오늘이 그 요일이고 아직 시작 전이면 오늘**, 시작했으면 다음 주 그 요일.
 * 그 밖에는 다가오는 그 요일이다. [이번 주 매칭 만들기]가 채우는 날짜와, 이미 만든 매칭을 찾는 날짜가 같은 이 값을 읽는다.
 */
export function nextOccurrence(weekday: number, startTime: string, now: Date = new Date()): string {
    const today = kstNow(now)
    const [h, m] = startTime.split(':').map(Number)
    let ahead = (weekday - today.weekday + 7) % 7
    if (ahead === 0 && today.minutes >= h * 60 + (m || 0)) ahead = 7
    const day = new Date(`${today.iso}T00:00:00Z`)
    day.setUTCDate(day.getUTCDate() + ahead)
    return day.toISOString().slice(0, 10)
}

/** 매칭 탭의 한 줄 — 「매주 화 20:00 · 양재 시민의숲 · 남복 · 8명」 */
export function recurringSummary(t: Pick<ClubRecurring, 'weekday' | 'startTime' | 'courtName' | 'matchType' | 'capacity'>): string {
    return [`매주 ${WEEKDAY_NAMES[t.weekday] ?? ''} ${t.startTime}`, t.courtName, MATCH_TYPE_LABELS[t.matchType], `${t.capacity}명`].join(' · ')
}

/** 버튼 옆의 실제 날짜 — 「12.29 (화)」. 「이번 주」가 오늘이 지난 뒤에는 다음 주 그 요일이라 날짜로 말한다 */
export function recurringDateLabel(t: Pick<ClubRecurring, 'weekday' | 'startTime'>, now: Date = new Date()): string {
    return formatDayWithWeekday(nextOccurrence(t.weekday, t.startTime, now))
}

/**
 * 그 날 · 그 시각의 클럽 매칭이 이미 있나 — 있으면 버튼 대신 그 매칭으로 가는 링크를 세운다(같은 모임을 두 번 열지 않게).
 * 저장하는 표시가 아니다: 클럽의 매칭 목록에서 날짜와 시작 시각이 같은 것을 찾을 뿐이다(누가 손으로 만든 것이어도 같다).
 */
export function findRecurringMatch<T extends { playedAt: string; playedTime?: string | null }>(
    matches: T[], t: Pick<ClubRecurring, 'weekday' | 'startTime'>, now: Date = new Date(),
): T | null {
    const date = nextOccurrence(t.weekday, t.startTime, now)
    return matches.find((m) => m.playedAt === date && (m.playedTime ?? '').slice(0, 5) === t.startTime) ?? null
}

/** 정기 모임을 정하고 고치는 화면 */
export function clubRecurringHref(clubId: string): string {
    return `${CLUBS_PATH}/${clubId}/recurring`
}

/** [이번 주 매칭 만들기]의 주소 — 값은 주소에 싣지 않는다: 매칭 만들기 화면이 꼬리의 id로 틀을 읽어 폼을 채운다 */
export function clubRecurringMatchHref(clubId: string, templateId: string): string {
    return `/matches/new?club=${encodeURIComponent(clubId)}&recurring=${encodeURIComponent(templateId)}`
}

export const RECURRING_EMPTY_LINE = '매주 같은 요일 · 같은 코트에서 모인다면 정기 모임으로 적어 두세요. 그 값으로 클럽 매칭을 한 번에 엽니다'
export const RECURRING_DELETE_CONFIRM = { title: '정기 모임을 지울까요?', description: '적어 둔 요일 · 코트 · 인원이 지워집니다. 이미 만든 매칭은 그대로입니다.' }
