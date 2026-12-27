import { formatDayWithWeekday } from '@/lib/format'
import { formatCourt } from '@/lib/matches/court'
import { formatWon } from '@/lib/matches/fee'
import { formatMatchHours } from '@/lib/matches/when'
import type { NotificationPayload } from '@/types'

/** 값이 없던(또는 비운) 쪽의 글자 — 매칭 머리의 「코트비 미정」과 같은 말 */
const UNSET = '미정'

type When = { playedAt?: string; playedTime?: string; durationMinutes?: number }

const hoursOf = (w: When) => formatMatchHours(w.playedTime, w.durationMinutes ?? 0)

/** 「12.28 (월) 19:00~21:00」 — 시각을 모르면 날짜만, 날짜도 없으면 「미정」 */
function whenText(w: When): string {
    if (!w.playedAt) return UNSET
    const hours = hoursOf(w)
    const day = formatDayWithWeekday(w.playedAt)
    return hours ? `${day} ${hours}` : day
}

/**
 * 「매칭 변경」 알림의 **전 → 후 줄**(0165) — 바뀐 항목마다 한 줄. DB `update_match`가 바뀐 항목의 옛 값만 `before`에 싣고,
 * 바뀐 뒤의 값은 공통 스냅샷(일시 · 코트 이름)과 `courtNo` · `courtFee`가 말한다.
 *
 *   일시 12.28 (월) 19:00~21:00 → 12.29 (화) 20:00~22:00   (같은 날이면 뒤쪽은 시각만)
 *   코트 올림픽공원 · 3번 코트 → 양재시민의숲
 *   코트비 40,000원 → 48,000원                              (없던 값 · 비운 값은 「미정」)
 *
 * `before`가 없는 옛 행(0135)은 빈 배열이다 — 문장만 말한다(`labels.ts`).
 */
export function matchChangeLines(p: NotificationPayload): string[] {
    const before = p.before
    if (!before) return []
    const changed = new Set(p.changed ?? [])
    const lines: string[] = []

    if (changed.has('when')) {
        const afterHours = hoursOf(p)
        // 날짜가 같으면 뒤쪽은 시각만 — 한 줄이 짧아야 좁은 화면 · 휴대폰 알림에서 한눈에 읽힌다
        const after = before.playedAt === p.playedAt && afterHours ? afterHours : whenText(p)
        lines.push(`일시 ${whenText(before)} → ${after}`)
    }
    if (changed.has('court')) {
        lines.push(`코트 ${formatCourt(before.courtName, before.courtNo) || UNSET} → ${formatCourt(p.courtName, p.courtNo) || UNSET}`)
    }
    if (changed.has('fee')) {
        const won = (fee: number | undefined) => (typeof fee === 'number' ? formatWon(fee) : UNSET)
        lines.push(`코트비 ${won(before.courtFee)} → ${won(p.courtFee)}`)
    }
    return lines
}
