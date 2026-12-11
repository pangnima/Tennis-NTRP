import { Star } from 'lucide-react'

import { STEPS_PER_TIER, stepOfRung, tierOfRung, TIER_TEXT } from '@/lib/rating/tier'
import { cn } from '@/lib/utils'

type Props = {
    /** 지키고 있는 칸 — 채워진 별의 수가 단계다(골드 1 = ★☆☆ · 골드 3 = ★★★, 다 차면 다음 티어의 ★☆☆) */
    rung: number
    /** 별 한 개의 크기(px). 기본 12 */
    size?: number
    className?: string
}

/**
 * 단계 별 — 티어 이름 옆·방패 아래에 서는 별 세 칸. 그림 자리에서는 숫자 대신 이 별이 단계를 말하고(「골드 ★★☆」),
 * 문장·칩처럼 글자만 서는 자리는 `rungLabel`의 「골드 2」를 쓴다. 챌린저는 단계가 없어 그리지 않는다.
 * 읽어 주는 글자는 「2단계」 한 마디(별은 장식).
 */
export function TierStars({ rung, size = 12, className }: Props) {
    const step = stepOfRung(rung)
    if (step === null) return null
    const tone = TIER_TEXT[tierOfRung(rung)]
    return (
        <span className={cn('inline-flex shrink-0 items-center gap-px', className)}>
            <span className="sr-only">{step + 1}단계</span>
            {Array.from({ length: STEPS_PER_TIER }, (_, i) => (
                <Star
                    key={i}
                    aria-hidden
                    width={size}
                    height={size}
                    strokeWidth={2}
                    className={i <= step ? cn(tone, 'fill-current') : 'text-muted-foreground'}
                />
            ))}
        </span>
    )
}
