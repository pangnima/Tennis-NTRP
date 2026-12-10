import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

/**
 * 랜딩 벤토의 **타일** — 둥근 면(16px) 하나. 테두리·그림자 없이 면의 색으로만 갈린다.
 * 면은 셋뿐이다(12-10 — 색 면이 많다는 오너 의견): 회색(`ink`, 기본) · 노랑(`spot`, 로고 타일 하나) ·
 * 카드(`card` + 테두리, 입력 칸이 있는 로그인 타일 — 칸과 버튼이 앱의 카드 위와 같은 대비를 갖는다).
 * 그 밖의 색은 사진이 낸다(`PhotoBackdrop`). 노랑 면에서는 포커스 링도 그 면의 글자색으로 바꾼다 — 민트 링은 노랑 위에서 3:1이 안 된다.
 */
export type TileSurface = 'ink' | 'spot' | 'card'

const SURFACE: Record<TileSurface, string> = {
    ink: 'bg-secondary text-foreground',
    spot: 'bg-spot-solid text-spot-foreground [--ring:var(--spot-foreground)]',
    card: 'border border-border bg-card text-foreground',
}

/** 등장 — 타일이 순서대로 한 번 떠오른다. 움직임을 줄인 기기에서는 처음부터 제자리(`motion-safe`) */
const ENTER = 'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 motion-safe:ease-out motion-safe:fill-mode-backwards'
const DELAY = ['', 'motion-safe:delay-100', 'motion-safe:delay-150', 'motion-safe:delay-200', 'motion-safe:delay-300'] as const

type TileStyle = {
    surface?: TileSurface
    /** 등장 순서(1~4). 0 = 움직이지 않는다 — 첫 화면의 제목은 처음부터 보여야 한다 */
    enter?: 0 | 1 | 2 | 3 | 4
    className?: string
}

export function bentoTileClass({ surface = 'ink', enter = 0, className }: TileStyle = {}): string {
    return cn('relative overflow-hidden rounded-3xl', SURFACE[surface], enter > 0 && ENTER, DELAY[enter], className)
}

type Props = TileStyle & Omit<ComponentProps<'div'>, 'className'>

export function BentoTile({ surface, enter, className, ...rest }: Props) {
    return <div className={bentoTileClass({ surface, enter, className })} {...rest} />
}
