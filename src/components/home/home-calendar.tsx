'use client'

import { useState } from 'react'
import { ActionButton } from '@/components/common/action-button'
import { CalendarDot, HomeCalendarDayList } from '@/components/home/home-calendar-day-list'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { CALENDAR_WEEKDAYS, dayAriaSummary, dayMarks, formatCalendarDay, isRedDay, monthGrid, monthOf, shiftMonth, type CalendarDay } from '@/lib/matches/calendar'
import { holidayName } from '@/lib/matches/holidays'
import { cn } from '@/lib/utils'

type Props = {
    /** 날짜('YYYY-MM-DD') → 그날의 일정 — 서버가 만든다(`buildCalendarDays`) */
    days: Record<string, CalendarDay>
    /** 오늘(KST) — 서버가 넘긴다(브라우저 시계로 다시 세면 서버가 그린 것과 어긋날 수 있다) */
    today: string
}

/**
 * 홈의 「내 일정」 달력(12-11 오너 결정 — 일정 내보내기 대신 앱 안의 달력). 날짜 아래 점 둘이 전부다:
 * 매칭 예정(노랑 — 진행 중인 매칭도 여기) · 친 날(무채색) — 개수·승패로 칠하지 않는다. 날짜를 누르면 옆(좁으면 아래)에 그날의 줄이 나온다.
 * 주는 일~토, 일요일과 공휴일은 빨간 숫자다(`holiday` 색 — 공휴일 이름은 고른 날의 줄과 칸의 읽는 말이 말한다).
 * 달 넘기기는 화면 안 상태다(재료가 이미 다 와 있어 주소를 바꾸지 않는다). 넓은지는 화면이 아니라 카드의 폭으로 본다.
 */
export function HomeCalendar({ days, today }: Props) {
    const [month, setMonth] = useState(() => monthOf(today))
    const [picked, setPicked] = useState(today)
    const weeks = monthGrid(month)

    const pick = (date: string) => {
        setPicked(date)
        // 이웃 달의 날짜를 누르면 그 달로 넘어간다
        setMonth(monthOf(date))
    }

    return (
        <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h2 className={TYPO.h3}>내 일정</h2>
                <div className="ml-auto flex items-center gap-1">
                    <ActionButton size="sm" variant="ghost" aria-label="이전 달" onClick={() => setMonth((m) => shiftMonth(m, -1))}>이전</ActionButton>
                    <p className={cn(TYPO.body2Strong, 'min-w-24 text-center tabular-nums')} aria-live="polite">{month.year}년 {month.month}월</p>
                    <ActionButton size="sm" variant="ghost" aria-label="다음 달" onClick={() => setMonth((m) => shiftMonth(m, 1))}>다음</ActionButton>
                    <ActionButton size="sm" variant="outline" className="ml-1" onClick={() => pick(today)}>오늘</ActionButton>
                </div>
            </div>

            <div className={cn(CARD_BASE, '@container p-3 sm:p-4')}>
                <div className="grid gap-4 @2xl:grid-cols-[22rem_minmax(0,1fr)] @2xl:gap-6">
                    <div>
                        <div className="grid grid-cols-7">
                            {CALENDAR_WEEKDAYS.map((w, i) => <span key={w} className={cn(TYPO.label, 'pb-1 text-center', i === 0 && 'text-holiday')}>{w}</span>)}
                            {weeks.flat().map((date) => {
                                const day = days[date]
                                const marks = dayMarks(day)
                                const inMonth = monthOf(date).month === month.month
                                const summary = dayAriaSummary(day)
                                const holiday = holidayName(date)
                                return (
                                    <button
                                        key={date}
                                        type="button"
                                        aria-pressed={picked === date}
                                        aria-label={[formatCalendarDay(date), date === today ? '오늘' : null, holiday, summary || null].filter(Boolean).join(', ')}
                                        onClick={() => pick(date)}
                                        className={cn(
                                            'flex h-11 flex-col items-center justify-center gap-1 rounded-md border text-body2 tabular-nums transition-colors hover:bg-muted',
                                            date === today ? 'border-foreground font-bold' : 'border-transparent',
                                            picked === date && 'bg-selected/10',
                                            !inMonth ? 'text-muted-foreground' : isRedDay(date) ? 'text-holiday' : 'text-foreground',
                                        )}
                                    >
                                        <span>{Number(date.slice(8))}</span>
                                        <span className="flex h-1.5 items-center gap-0.5">
                                            {marks.upcoming && <CalendarDot kind="upcoming" />}
                                            {marks.played && <CalendarDot kind="played" />}
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                        <p className={cn(TYPO.caption, 'mt-2 flex items-center gap-1.5 px-1')}>
                            <CalendarDot kind="upcoming" /> 매칭 예정
                            <span className="ml-2 inline-flex items-center gap-1.5"><CalendarDot kind="played" /> 친 날</span>
                        </p>
                    </div>
                    <HomeCalendarDayList date={picked} day={days[picked]} holiday={holidayName(picked)} />
                </div>
            </div>
        </section>
    )
}
