import type { ReactNode } from 'react'

import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/** 홈의 숫자 한 칸(게임·승률·NTRP) — 예시 조각도 같은 칸을 쓴다. `sub` = 숫자 아래 한 줄(NTRP의 「최근 게임 ▲0.04」) */
export function HomeStat({ label, value, sub, className }: { label: string; value: string; sub?: ReactNode; className?: string }) {
    return (
        <div className={cn(CARD_BASE, 'p-4', className)}>
            <p className={TYPO.label}>{label}</p>
            <p className="mt-1 text-h2 font-bold tabular-nums">{value}</p>
            {sub && <p className={cn(TYPO.caption, 'mt-0.5 tabular-nums')}>{sub}</p>}
        </div>
    )
}
