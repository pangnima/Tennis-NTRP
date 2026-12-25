import { CalendarClock } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { RECURRING_EMPTY_LINE, clubRecurringHref, clubRecurringMatchHref, recurringDateLabel, recurringSummary, type ClubRecurring } from '@/lib/clubs/recurring'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = {
    clubId: string
    recurring: ClubRecurring | null
    /** 클럽장 · 운영진 — 틀을 정하고 [이번 주 매칭 만들기]를 누른다(누른 사람이 그 매칭의 호스트다) */
    canManage: boolean
    /** 그 날 · 그 시각의 클럽 매칭이 이미 있으면 그 id — 버튼 대신 그 매칭으로 가는 링크가 선다 */
    existingMatchId: string | null
}

/**
 * 매칭 탭 맨 위의 **정기 모임** 한 줄(0160) — 「매주 화 20:00 · 코트 · 종목 · 8명」.
 *   · 클럽장 · 운영진: **[이번 주 매칭 만들기]**(옆에 실제 날짜 — 그 값이 채워진 매칭 만들기 폼이 열린다) ↔ 이미 만들었으면 [이번 주 정기 모임 보기] · [정기 모임 수정]
 *   · 클럽 회원: 한 줄과, 이미 열렸으면 [이번 주 정기 모임 보기]
 * 틀이 없으면 클럽장 · 운영진에게만 [정기 모임 정하기]가 서고, 회원에게는 아무것도 없다.
 * 매칭을 저절로 만들지 않는다 — 누르는 손이 있어야 열린다.
 */
export function ClubRecurringBar({ clubId, recurring, canManage, existingMatchId }: Props) {
    if (!recurring && !canManage) return null
    return (
        <section aria-label="정기 모임" className={cn(CARD_BASE, 'flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between')}>
            <div className="flex min-w-0 items-start gap-3">
                <CalendarClock className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 space-y-0.5">
                    <p className={TYPO.body2Strong}>정기 모임</p>
                    <p className={cn(recurring ? TYPO.body2 : TYPO.body2Muted, 'break-keep wrap-anywhere')}>
                        {recurring ? recurringSummary(recurring) : RECURRING_EMPTY_LINE}
                    </p>
                </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
                {!recurring && <ActionButton href={clubRecurringHref(clubId)} size="sm">정기 모임 정하기</ActionButton>}
                {recurring && existingMatchId && <ActionButton href={`/matches/${existingMatchId}`} size="sm">이번 주 정기 모임 보기</ActionButton>}
                {recurring && !existingMatchId && canManage && (
                    <>
                        <span className={cn(TYPO.caption, 'tabular-nums')}>{recurringDateLabel(recurring)}</span>
                        <ActionButton href={clubRecurringMatchHref(clubId, recurring.id)} variant="solid" size="sm">이번 주 매칭 만들기</ActionButton>
                    </>
                )}
                {recurring && canManage && <ActionButton href={clubRecurringHref(clubId)} variant="ghost" size="sm">정기 모임 수정</ActionButton>}
            </div>
        </section>
    )
}
