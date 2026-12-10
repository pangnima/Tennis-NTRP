import { BrandSymbol, BrandWordmark } from '@/components/common/brand-logo'
import { BentoTile } from '@/components/landing/bento-tile'
import { cn } from '@/lib/utils'

type Props = { enter?: 0 | 1 | 2 | 3 | 4; className?: string }

/**
 * 로고 타일 — 노랑 면 위에 한 가지 색으로 그린 큰 로고(`tone="mono"`: 배지 없이 궤적·공·글자만).
 * 상단 바의 로고가 이미 이름을 말하므로 이 타일은 그림이다(`aria-hidden`).
 */
export function BrandTile({ enter, className }: Props) {
    return (
        <BentoTile surface="spot" enter={enter} className={cn('flex flex-col items-center justify-center gap-3 p-4 lg:gap-5', className)} aria-hidden>
            <BrandSymbol tone="mono" className="size-20 lg:size-32" />
            <BrandWordmark tone="mono" className="h-5 lg:h-8" />
        </BentoTile>
    )
}
