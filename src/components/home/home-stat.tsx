import type { ReactNode } from 'react'

import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 홈의 숫자 한 칸(게임·승률·NTRP) — 예시 조각도 같은 칸을 쓴다. `sub` = 덧말(NTRP의 「최근 게임 ▲0.04」).
 * 덧말은 **이름 줄의 오른쪽**에 선다(12-23 오너 요청 — 숫자 아래 한 줄이라 세 칸이 모두 한 줄씩 높아졌다).
 */
export function HomeStat({ label, value, sub, className }: { label: string; value: string; sub?: ReactNode; className?: string }) {
    return (
        <div className={cn(CARD_BASE, 'px-3 py-2.5 sm:p-4', className)}>
            <p className="flex items-baseline justify-between gap-1">
                <span className={TYPO.label}>{label}</span>
                {sub && <span className={cn(TYPO.caption, 'whitespace-nowrap tabular-nums')}>{sub}</span>}
            </p>
            <p className="mt-0.5 text-h3 font-bold tabular-nums sm:mt-1 sm:text-h2">{value}</p>
        </div>
    )
}
