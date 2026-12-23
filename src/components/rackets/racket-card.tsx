import { CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { RacketActions } from '@/components/rackets/racket-actions'
import { StringGauges, StringStatusChip } from '@/components/rackets/string-status'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { formatShortDate } from '@/lib/format'
import { stringSummary } from '@/lib/rackets/racket'
import { STRING_TYPE_LABEL } from '@/lib/rackets/string-health'
import type { RacketView } from '@/lib/rackets/view'
import { cn } from '@/lib/utils'

/**
 * 라켓 한 자루 — 이름 · 「주력」 칩 · 상태 칩 / 줄 정보 · 줄 간 날 / 두 지표(친 게임 · 지난 날) / 버튼 줄.
 * 경기 기록은 주력 라켓에만 더해진다 — 주력이 아닌 라켓은 날짜와 레슨으로만 센다고 한 줄로 말한다.
 */
export function RacketCard({ view, today }: { view: RacketView; today: string }) {
    const { racket, health } = view
    return (
        <li className={cn(CARD_BASE, 'space-y-4 p-5 sm:p-6')}>
            <div className="space-y-1">
                <div className="flex items-start justify-between gap-3">
                    <h2 className={cn(TYPO.h4, 'flex min-w-0 flex-wrap items-center gap-2')}>
                        <span className="min-w-0 break-keep wrap-anywhere">{racket.name}</span>
                        {racket.primary && <span className={cn(chipClass({ size: 'micro' }), CHIP_NEUTRAL)}>주력</span>}
                    </h2>
                    <StringStatusChip status={health.status} />
                </div>
                <p className={cn(TYPO.body2, 'break-keep wrap-anywhere')}>
                    {stringSummary(racket, STRING_TYPE_LABEL[racket.stringType])}
                    <span className="text-muted-foreground"> · 줄 간 날 </span>{formatShortDate(racket.lastStrungAt)}
                </p>
            </div>
            <StringGauges health={health} />
            {!racket.primary && <p className={cn(TYPO.caption, 'break-keep')}>경기 기록은 주력 라켓에만 더해집니다. 이 라켓은 날짜와 레슨으로만 셉니다.</p>}
            <RacketActions racket={racket} today={today} />
        </li>
    )
}
