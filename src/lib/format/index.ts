/**
 * 날짜·시간 포맷 공용 헬퍼 (`lib/format/index.ts` — 전화번호·연월은 같은 디렉터리의 phone.ts·year-month.ts, Week 69에 파일과 동명 디렉터리 공존을 정리).
 * 여러 컴포넌트에서 중복 정의되던 포맷 함수를 단일화.
 */

/** ISO 문자열을 "방금 전 / N분 전 / N시간 전 / N일 전" 상대 시간으로 변환 */
export function formatRelativeTime(isoString: string): string {
    const diffMs = Date.now() - new Date(isoString).getTime()
    const diffMin = Math.floor(diffMs / 60000)
    if (diffMin < 1) return '방금 전'
    if (diffMin < 60) return `${diffMin}분 전`
    const diffH = Math.floor(diffMin / 60)
    if (diffH < 24) return `${diffH}시간 전`
    return `${Math.floor(diffH / 24)}일 전`
}

/** "6월 5일" 형식 (월/일) — 목록의 날짜 칸에는 쓰지 않는다(요일이 없다 — `formatDayWithWeekday`). 기간·요약 문장용 */
export function formatShortDate(dateStr: string): string {
    // 날짜만 있는 글자(`YYYY-MM-DD`)는 UTC 자정으로 읽힌다 — 같은 UTC로 적어야 시간대가 늦은 기기에서 하루 앞으로 밀리지 않는다
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    return new Intl.DateTimeFormat('ko-KR', { month: 'short', day: 'numeric', ...(dateOnly ? { timeZone: 'UTC' } : {}) }).format(new Date(dateStr))
}

/** 오늘 날짜 'YYYY-MM-DD' (Asia/Seoul). sv-SE 로케일이 ISO 형식을 그대로 낸다. */
export function todayIsoKst(now: Date = new Date()): string {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(now)
}

// ── 경기 시각(시 단위) ──
// 개인 경기 시각은 시(hour)만 받는다. 저장 포맷은 기존과 같은 'HH:MM'(분은 항상 00)이라 DB time 컬럼·검증 정규식은 그대로.

/** 경기 시각 select 옵션 — 값 'HH:00', 라벨 'N시' (00시~23시) */
export const HOUR_OPTIONS: { value: string; label: string }[] = Array.from({ length: 24 }, (_, h) => ({
    value: `${String(h).padStart(2, '0')}:00`,
    label: `${h}시`,
}))

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const
/** 요일 이름 — 날짜 표기 헬퍼가 모두 이 표 하나를 읽는다(달력·기한·목록이 서로 다른 철자를 쓰지 않게) */
export const WEEKDAY_LABELS = WEEKDAYS

/** 'YYYY-MM-DD'의 요일 — 날짜 문자열은 KST 달력 값이라 시간대 변환 없이 요일만 구한다 */
export function weekdayOf(dateStr: string): string | null {
    const [y, m, d] = dateStr.split('-').map(Number)
    if (!y || !m || !d) return null
    // UTC로 만들어 요일만 읽는다 — 로컬 시간대(서버 UTC·브라우저 KST)에 따라 하루가 밀리지 않게
    return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

/** 'YYYY-MM-DD' → '11.26 (목)' — **목록·카드의 날짜 칸**. 날짜 문자열은 KST 달력 값이라 시간대 변환 없이 요일만 구한다. */
export function formatDayWithWeekday(dateStr: string): string {
    const weekday = weekdayOf(dateStr)
    if (!weekday) return dateStr
    const [, m, d] = dateStr.split('-').map(Number)
    return `${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')} (${weekday})`
}

/**
 * 'YYYY-MM-DD' → '12월 16일 (수)' — **문장·제목의 날짜**(달력이 고른 날의 제목, 기한을 말하는 줄).
 * 목록의 좁은 칸은 `formatDayWithWeekday`(「12.16 (수)」)를 쓴다 — 같은 날을 두 모양으로 적지 않으려면 자리가 정한다(12-16).
 */
export function formatDayLongWithWeekday(dateStr: string): string {
    const weekday = weekdayOf(dateStr)
    if (!weekday) return dateStr
    const [, m, d] = dateStr.split('-').map(Number)
    return `${m}월 ${d}일 (${weekday})`
}
