import type { ReactNode } from 'react'
import { EmptyArt, type EmptyArtName } from '@/components/common/empty-art'
import { EMPTY_BLOCK } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = {
    /** 문구 위의 장식 그림 — 이름으로 고른다(`EmptyArt`, 색은 토큰을 따라간다) */
    art?: EmptyArtName
    title: ReactNode
    description?: ReactNode
    /** 제목·설명 아래 슬롯(장식 칩 등) */
    children?: ReactNode
    /** CTA 링크들 — 있으면 가로로 나란히 */
    actions?: ReactNode
    /** md = 섹션 전체가 빈 큰 자리(그림 132×96·py-12), sm = 카드 안·목록 자리(96×64) */
    size?: 'sm' | 'md'
    className?: string
}

/**
 * 빈 상태 — `EMPTY_BLOCK`을 손으로 조립하던 일곱 자리를 하나로(Week 69). 그림이 없으면 문구만 가운데 둔다.
 */
export function EmptyState({ art, title, description, children, actions, size = 'sm', className }: Props) {
    const md = size === 'md'
    return (
        <div className={cn(EMPTY_BLOCK, 'flex flex-col items-center justify-center', md ? 'gap-4 py-12' : 'gap-3', className)}>
            {art && <EmptyArt name={art} size={size} />}
            <div className="space-y-1">
                <p className={md ? 'text-body font-medium text-foreground' : 'text-foreground'}>{title}</p>
                {description && <p className={md ? 'text-body2 text-muted-foreground' : 'text-caption'}>{description}</p>}
            </div>
            {children}
            {actions && <div className="flex flex-wrap items-center justify-center gap-2">{actions}</div>}
        </div>
    )
}
