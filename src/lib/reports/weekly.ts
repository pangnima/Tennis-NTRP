import { formatUTC, isoWeekday, isValidDate, parseUTC } from '@/lib/analytics/date-utils'
import { formatDayLongWithWeekday, todayIsoKst } from '@/lib/format'
import { toPersonalMatches } from '@/lib/games/perspective'
import { summarizeGames } from '@/lib/games/summary'
import { replayPersonalRatings } from '@/lib/rating/personal-rating'
import type { Game } from '@/types'

/**
 * 주간 리포트(활성화 기능 2단계, 12-23) — **지난주(월~일)에 친 게임**의 전적 · NTRP 변화 · 최다 파트너.
 *
 * 저장하지 않는다 — 화면(`/weekly`)과 월요일 알림(`lib/reports/weekly-send.ts`)이 같은 함수로 그때그때 만든다.
 * 주는 **경기 날짜**(`playedAt`)로 가른다: 일요일 경기를 월요일에 적어도 지난주의 게임이다.
 * 날짜는 전부 KST의 `YYYY-MM-DD` 글자다(글자 비교만 — 시각을 섞지 않는다).
 */
export type Week = { start: string; end: string }

function shiftDays(iso: string, days: number): string {
    const d = parseUTC(iso)
    d.setUTCDate(d.getUTCDate() + days)
    return formatUTC(d)
}

/** 그 날짜가 속한 주(월요일 ~ 일요일) */
export function weekOf(dateIso: string): Week {
    const start = shiftDays(dateIso, -isoWeekday(dateIso))
    return { start, end: shiftDays(start, 6) }
}

/** 지난주 — 오늘(KST)이 속한 주의 바로 앞 주 */
export function previousWeekKst(now: Date = new Date()): Week {
    return weekOf(shiftDays(weekOf(todayIsoKst(now)).start, -7))
}

/**
 * 주소의 `?week=`를 주로 — 그 날짜가 속한 주(월요일로 맞춘다). 형식이 틀렸거나 **아직 끝나지 않은 주**면 지난주로 물러선다
 * (옛 알림을 눌러도 그 알림이 말한 주가 열린다 — 알림 링크가 그 주의 월요일을 싣는다).
 */
export function resolveWeek(param: string | null | undefined, now: Date = new Date()): Week {
    const fallback = previousWeekKst(now)
    if (!param || !/^\d{4}-\d{2}-\d{2}$/.test(param) || !isValidDate(param)) return fallback
    const week = weekOf(param)
    return week.start > fallback.start ? fallback : week
}

/** 「12월 15일 (월) ~ 12월 21일 (일)」 */
export function weekRangeLabel(week: Week): string {
    return `${formatDayLongWithWeekday(week.start)} ~ ${formatDayLongWithWeekday(week.end)}`
}

export const weeklyHref = (weekStart?: string) => (weekStart ? `/weekly?week=${weekStart}` : '/weekly')

export type WeeklyReport = {
    week: Week
    games: number
    wins: number
    losses: number
    draws: number
    winRate: number | null
    /** 그 주 첫 게임 전 · 마지막 게임 뒤의 NTRP와 그 차 — 그 주에 게임이 없으면 null */
    ntrpBefore: number | null
    ntrpAfter: number | null
    ntrpDelta: number | null
    /** 그 주 복식에서 가장 많이 함께 선 사람 — 이름은 받은 게임의 라벨 그대로(「닉네임(김*수)」 · 비회원은 적은 이름) */
    topPartner: { name: string; games: number } | null
}

/**
 * 한 회원의 주간 리포트.
 * @param games 그 회원의 **전체** 게임 — NTRP는 처음부터 다시 재생해야 그 주의 앞뒤 값이 나온다. 예정 게임(스코어 없음)은 여기서 뺀다.
 * @param selfNtrp 가입 때 적은 NTRP(재생의 시작값)
 */
export function buildWeeklyReport(games: Game[], userId: string, week: Week, selfNtrp: number | null): WeeklyReport {
    const scored = games.filter((g) => g.sets.length > 0)
    const inWeek = (playedAt: string) => playedAt >= week.start && playedAt <= week.end
    const summary = summarizeGames(scored.filter((g) => inWeek(g.playedAt)), userId)

    const matches = toPersonalMatches(scored, userId)
    // 재생 기록의 `createdAt`은 경기 날짜다(`replayPersonalRatings`) — 기록한 시각이 아니다
    const points = replayPersonalRatings(matches, selfNtrp, () => undefined).history.filter((p) => inWeek(p.createdAt))
    const first = points[0]
    const last = points.at(-1)

    const partners = new Map<string, { name: string; games: number; latest: string }>()
    for (const m of matches) {
        if (!inWeek(m.playedAt) || !m.partnerName) continue
        const key = m.partnerUserId ?? `guest:${m.partnerName}`
        const seen = partners.get(key)
        const stamp = `${m.playedAt} ${m.createdAt}`
        partners.set(key, { name: m.partnerName, games: (seen?.games ?? 0) + 1, latest: seen && seen.latest > stamp ? seen.latest : stamp })
    }
    // 동점이면 더 최근에 함께 선 사람, 그것도 같으면 이름순 — 같은 입력이면 늘 같은 사람이다
    const top = [...partners.values()].sort((a, b) => b.games - a.games || b.latest.localeCompare(a.latest) || a.name.localeCompare(b.name, 'ko'))[0]

    return {
        week, ...summary,
        ntrpBefore: first?.ratingBefore ?? null,
        ntrpAfter: last?.ratingAfter ?? null,
        ntrpDelta: first && last ? last.ratingAfter - first.ratingBefore : null,
        topPartner: top ? { name: top.name, games: top.games } : null,
    }
}
