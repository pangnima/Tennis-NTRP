import type { ReactNode } from 'react'

import { TYPO } from '@/lib/design/tokens'
import { editStamp } from '@/lib/games/history'
import type { Message } from '@/lib/messages/message'
import { cn } from '@/lib/utils'

/**
 * 쪽지 한 통 — 내 것은 오른쪽(「내 것」의 색 `self`), 상대 것은 왼쪽(회색). 아래에 시각, 상대 쪽지에는 `actions`([신고]).
 * 본문은 사용자가 적은 글이라 `break-keep` + `wrap-anywhere`.
 */
export function MessageBubble({ message, actions }: { message: Message; actions?: ReactNode }) {
    return (
        <li className={cn('flex flex-col gap-1', message.mine ? 'items-end' : 'items-start')}>
            <p className={cn(
                TYPO.body2, 'max-w-[85%] rounded-lg px-3 py-2 whitespace-pre-line break-keep wrap-anywhere',
                message.mine ? 'bg-self/10' : 'bg-muted',
            )}>
                <span className="sr-only">{message.mine ? '나: ' : '상대: '}</span>
                {message.body}
            </p>
            <div className="flex items-center gap-2">
                {message.hidden && <span className={TYPO.caption}>운영자가 숨긴 쪽지 · 상대에게 보이지 않습니다</span>}
                <time dateTime={message.createdAt} className={cn(TYPO.caption, 'tabular-nums')}>{editStamp(message.createdAt)}</time>
                {actions}
            </div>
        </li>
    )
}
