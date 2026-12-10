import type { ElementType, ReactNode } from 'react'

import { chipClass, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { ExampleFrame } from '@/components/common/example-frame'
import { bentoTileClass } from '@/components/landing/bento-tile'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

export type ExamplePoint = { icon: ElementType; name: string; text: string }

type Props = {
    title: string
    body?: string
    /** 돌아오는 것 셋 — 아이콘 원 + 이름 + 한 줄(좁은 화면은 이름만) */
    points: readonly ExamplePoint[]
    /** 조각을 설명하는 sr-only 한 줄(안쪽은 `inert`) */
    label: string
    /** split = 넓은 화면에서 글 │ 조각 · stack = 글이 위, 조각이 아래 전폭(표·카드 그리드처럼 폭이 필요한 조각) */
    layout?: 'split' | 'stack'
    /** 조각 창의 클래스(좁은 화면에서 높이 자르기 등) */
    windowClassName?: string
    children: ReactNode
}

const COLS = 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8'

function ExamplePoints({ points, row }: { points: readonly ExamplePoint[]; row: boolean }) {
    return (
        <ul className={cn('flex flex-wrap gap-x-4 gap-y-2', row ? 'lg:grid lg:grid-cols-3 lg:gap-4' : 'mt-4 lg:mt-5 lg:flex-col lg:gap-3')}>
            {points.map(({ icon: Icon, name, text }) => (
                <li key={name} className="flex items-center gap-2 lg:items-start lg:gap-3">
                    <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-background lg:size-9">
                        <Icon className="size-3.5 lg:size-4" />
                    </span>
                    <span className="min-w-0">
                        <span className={cn(TYPO.body2Strong, 'block')}>{name}</span>
                        <span className={cn(TYPO.body2Muted, 'hidden break-keep lg:block')}>{text}</span>
                    </span>
                </li>
            ))}
        </ul>
    )
}

/**
 * **예시 패널** — 기록이 0건인 회원의 빈 자리를 맡는 벤토 타일 하나(랜딩과 같은 회색 면, 둥글기 16).
 * 영역은 둘: 글(「예시」 칩 · 제목 · 돌아오는 것 셋)과 조각(실제 화면 컴포넌트를 예시 값으로 그린 창 — `ExampleFrame`).
 * 버튼은 두지 않는다(화면마다 [게임 기록하기]는 이미 하나 있다). 양은 화면 폭이 고른다: 넓으면 넉넉하게, 좁으면 핵심만 —
 * 조각 쪽에서 `hidden lg:block`·`max-lg:max-h-*`로만 가른다(기기 판정 없음).
 */
export function ExamplePanel({ title, body, points, label, layout = 'split', windowClassName, children }: Props) {
    const split = layout === 'split'
    return (
        <section className={bentoTileClass({ className: cn('grid gap-5 p-5 lg:p-6', split && cn(COLS, 'lg:items-center')) })}>
            <div className={cn('min-w-0', !split && cn('grid gap-4 lg:items-end', COLS))}>
                <div className="min-w-0">
                    <span className={chipClass({ size: 'micro', className: CHIP_NEUTRAL })}>예시</span>
                    <h2 className={cn(TYPO.h2, 'mt-3 break-keep')}>{title}</h2>
                    {body && <p className={cn(TYPO.body2Muted, 'mt-1.5 break-keep')}>{body}</p>}
                    {split && <ExamplePoints points={points} row={false} />}
                </div>
                {!split && <ExamplePoints points={points} row />}
            </div>
            <div className="min-w-0">
                <ExampleFrame label={label} className={cn('rounded-lg bg-background p-3 lg:p-4', windowClassName)}>{children}</ExampleFrame>
            </div>
        </section>
    )
}
