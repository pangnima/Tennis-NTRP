import { CHIP_ATTENTION, CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { TYPO } from '@/lib/design/tokens'
import { gaugePercent, STRING_STATUS_LABEL, type StringHealth, type StringStatus } from '@/lib/rackets/string-health'
import { cn } from '@/lib/utils'

/** 상태의 색 — 양호는 무채, 임박은 주의, 권장은 위험. 칩과 막대가 같은 표를 읽는다 */
const STATUS_CHIP: Record<StringStatus, string> = { ok: CHIP_NEUTRAL, soon: CHIP_ATTENTION, due: 'border-destructive/50 text-destructive' }
const STATUS_BAR: Record<StringStatus, string> = { ok: 'bg-primary', soon: 'bg-spot-solid', due: 'bg-destructive' }

export function StringStatusChip({ status }: { status: StringStatus }) {
    return <span className={cn(chipClass(), 'shrink-0', STATUS_CHIP[status])}>{STRING_STATUS_LABEL[status]}</span>
}

const statusOf = (ratio: number): StringStatus => (ratio >= 1 ? 'due' : ratio >= 0.8 ? 'soon' : 'ok')

function Gauge({ label, value, ratio }: { label: string; value: string; ratio: number }) {
    const percent = gaugePercent(ratio)
    return (
        <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
                <span className={TYPO.caption}>{label}</span>
                <span className={cn(TYPO.body2, 'tabular-nums')}>{value}</span>
            </div>
            <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className={cn('h-full rounded-full', STATUS_BAR[statusOf(ratio)])} style={{ width: `${percent}%` }} />
            </div>
        </div>
    )
}

/** 막대 하나 — 둘 가운데 더 찬 쪽(홈의 스트링 줄). 색은 지금 상태 그대로 */
export function StringMeter({ health }: { health: StringHealth }) {
    const percent = gaugePercent(health.ratio)
    return (
        <span role="progressbar" aria-label="스트링 교체 주기" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="block h-1 overflow-hidden rounded-full bg-muted">
            <span className={cn('block h-full rounded-full', STATUS_BAR[health.status])} style={{ width: `${percent}%` }} />
        </span>
    )
}

/** 두 지표를 나란히 — 「게임 18 / 40」 · 「날짜 32 / 90일」. 막대는 제 지표의 비율로 칠한다(어느 쪽이 먼저 찼는지 보인다) */
export function StringGauges({ health }: { health: StringHealth }) {
    return (
        <div className="grid gap-3 sm:grid-cols-2">
            <Gauge label="친 게임" value={`${Number.isInteger(health.used) ? health.used : health.used.toFixed(1)} / ${health.targetGames}게임`} ratio={health.gameRatio} />
            <Gauge label="지난 날" value={`${health.days} / ${health.targetDays}일`} ratio={health.dayRatio} />
        </div>
    )
}
