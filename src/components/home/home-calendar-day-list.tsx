import { Link } from '@/components/common/app-link'

import { formatTally } from '@/lib/design/outcome'
import { CARD_HOVER, TYPO } from '@/lib/design/tokens'
import { CALENDAR_MATCH_STATE_LABEL, formatCalendarDay, type CalendarDay, type CalendarMatch, type CalendarMatchState } from '@/lib/matches/calendar'
import { cn } from '@/lib/utils'

/**
 * 달력의 점 — 표시는 둘뿐이다: 매칭 예정(노랑 = 아직 끝나지 않은 매칭 — **진행 중인 매칭도 여기**) · 친 날(무채색). 칸과 범례와 줄이 같은 점을 쓴다.
 * 예정은 노랑 채움 + 같은 계열 테두리 — 라이트의 `spot`(딥 골드)만으로는 6px 점이 회색 점과 갈리지 않는다(12-11 실측).
 */
export const CALENDAR_DOT = { upcoming: 'bg-spot-solid ring-1 ring-spot', played: 'bg-muted-foreground' } as const

export function CalendarDot({ kind }: { kind: keyof typeof CALENDAR_DOT }) {
    return <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', CALENDAR_DOT[kind])} />
}

const ROW = cn(CARD_HOVER, 'flex min-h-11 items-center gap-2.5 rounded-md px-2 py-1.5')

function MatchLine({ match, kind }: { match: CalendarMatch; kind: CalendarMatchState }) {
    const where = [match.hours, match.court].filter(Boolean).join(' · ')
    // 점은 둘뿐이다 — 진행 중인 매칭도 아직 끝나지 않았으니 「매칭 예정」의 노란 점을 쓴다. 자리의 말은 글자가 한다
    const dot = kind === 'past' ? 'played' : 'upcoming'
    return (
        <li>
            <Link href={`/matches/${match.id}`} className={ROW}>
                <CalendarDot kind={dot} />
                <span className="min-w-0 flex-1">
                    <span className={cn(TYPO.body2Strong, 'block break-keep wrap-anywhere')}>{match.title}</span>
                    {where && <span className={cn(TYPO.caption, 'block break-keep')}>{CALENDAR_MATCH_STATE_LABEL[kind]} · {where}</span>}
                </span>
            </Link>
        </li>
    )
}

/**
 * 고른 날의 일정 — 매칭마다 한 줄(매칭 상세로), 친 게임이 있으면 전적 한 줄(경기 결과로). 없으면 한 줄로 말한다.
 * 달력의 점은 색이라, 뜻은 여기 글자가 말한다 — 줄의 말(「진행 중인 매칭」·「매칭 예정」·「지난 매칭」)은 달력의 표 하나를 읽는다.
 * 순서는 지금 쓸모 있는 것부터 — 진행 중 → 예정 → 지난 → 전적.
 */
export function HomeCalendarDayList({ date, day, holiday }: { date: string; day: CalendarDay | undefined; holiday: string | null }) {
    const empty = !day || (day.live.length === 0 && day.upcoming.length === 0 && day.past.length === 0 && !day.tally)
    return (
        <div className="min-w-0" aria-live="polite">
            <p className={cn(TYPO.body2Strong, 'px-2')}>
                {formatCalendarDay(date)}
                {holiday && <span className="ml-2 font-medium text-holiday">{holiday}</span>}
            </p>
            {empty ? (
                <p className={cn(TYPO.body2Muted, 'px-2 py-3')}>일정이 없습니다</p>
            ) : (
                <ul className="mt-1.5 space-y-0.5">
                    {day.live.map((m) => <MatchLine key={m.id} match={m} kind="live" />)}
                    {day.upcoming.map((m) => <MatchLine key={m.id} match={m} kind="upcoming" />)}
                    {day.past.map((m) => <MatchLine key={m.id} match={m} kind="past" />)}
                    {day.tally && (
                        <li>
                            <Link href="/games" className={ROW}>
                                <CalendarDot kind="played" />
                                <span className={cn(TYPO.body2, 'tabular-nums')}>{formatTally(day.tally)}</span>
                            </Link>
                        </li>
                    )}
                </ul>
            )}
        </div>
    )
}
