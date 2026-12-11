import type { ElementType } from 'react'

import { EVENT_TONE, type EventTone } from '@/lib/design/event-visual'
import { cn } from '@/lib/utils'

/** md 32 = 알림 줄(아바타 md와 같은 크기) · sm 24 = 자동 댓글(아바타 자리 가운데) */
const SIZE = {
    md: { circle: 'size-8', icon: 'size-4' },
    sm: { circle: 'size-6', icon: 'size-3.5' },
} as const

type Props = {
    icon: ElementType
    tone: EventTone
    size?: keyof typeof SIZE
}

/**
 * **사건 아이콘** — 알림 줄과 자동 댓글 앞에 서는 아이콘 원(docs/design-system.md §6.4).
 * 아이콘이 무슨 일인지, 색이 나에게 어떤 일인지 말한다. 뜻은 옆의 글자가 이미 말하므로 `aria-hidden`.
 * 색은 `EVENT_TONE`이 정한다(아이콘 색은 `stroke-*` — 이유는 그 파일의 주석).
 */
export function EventIcon({ icon: Icon, tone, size = 'md' }: Props) {
    const cls = EVENT_TONE[tone]
    return (
        <span aria-hidden className={cn('flex shrink-0 items-center justify-center rounded-full', SIZE[size].circle, cls.circle)}>
            <Icon className={cn(SIZE[size].icon, cls.icon)} />
        </span>
    )
}
