import type { ChipSize } from '@/components/common/chip-class'
import { OUTCOME_CELL_LABEL, OUTCOME_CELL_STYLE } from '@/lib/design/outcome'
import { cn } from '@/lib/utils'

type Outcome = 'W' | 'L' | 'D'

/** 정사각형 — 칩 크기 표의 높이를 그대로 쓴다(micro 18 · chip 24 · sm 32, `chip-class.ts`) */
const SIZE: Record<ChipSize, string> = {
    micro: 'size-4.5 text-micro',
    chip: 'size-6 text-caption',
    sm: 'size-8 text-caption',
}

/**
 * 결과 칸 하나(「승」·「패」·「무」) — 최근 폼·상대 전적이 같은 칸을 쓴다(예전에는 W/L 글자 칸과 승/패 글자 칸이 세 벌이었다).
 * 경기 결과의 한 줄(`GameRow`)은 칩(`result-badge`)이라 이 칸이 아니다.
 */
export function OutcomeCell({ outcome, size = 'chip', className }: { outcome: Outcome; size?: ChipSize; className?: string }) {
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center justify-center rounded-sm border font-bold leading-none',
                SIZE[size], OUTCOME_CELL_STYLE[outcome], className,
            )}
        >
            {OUTCOME_CELL_LABEL[outcome]}
        </span>
    )
}

/** 결과 칸 한 줄 — 순서는 호출부가 정한다(최근 폼 = 옛것 → 최신, 상대 전적 = 최신 먼저) */
export function OutcomeStrip({ outcomes, size = 'chip', className }: { outcomes: Outcome[]; size?: ChipSize; className?: string }) {
    return (
        <div className={cn('flex flex-wrap items-center', size === 'micro' ? 'gap-1' : 'gap-1.5', className)}>
            {outcomes.map((o, i) => <OutcomeCell key={i} outcome={o} size={size} />)}
        </div>
    )
}
