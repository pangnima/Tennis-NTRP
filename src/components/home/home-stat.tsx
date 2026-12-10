import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/** 홈의 숫자 한 칸(게임·승률·NTRP) — 예시 조각도 같은 칸을 쓴다 */
export function HomeStat({ label, value, className }: { label: string; value: string; className?: string }) {
    return (
        <div className={cn(CARD_BASE, 'p-4', className)}>
            <p className={TYPO.label}>{label}</p>
            <p className="mt-1 text-h2 font-bold tabular-nums">{value}</p>
        </div>
    )
}
