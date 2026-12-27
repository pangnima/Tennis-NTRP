import type { Notification } from '@/types'
import { EventIcon } from '@/components/common/event-icon'
import { formatRelativeTime } from '@/lib/format'
import { notificationLabel, notificationTitleLine } from '@/lib/notifications/labels'
import { notificationVisual } from '@/lib/notifications/visuals'
import { cn } from '@/lib/utils'

type Props = {
    notification: Notification
    /** 드롭다운용 — 본문을 한 줄로 자른다 */
    compact?: boolean
    /** 낙관적 읽음 — 서버 값(readAt)보다 앞서 화면이 먼저 읽음으로 그린다 */
    read?: boolean
}

/**
 * 알림 한 줄 — 헤더 드롭다운과 `/me/notifications`가 같은 것을 그린다(Week 71).
 * 문구는 labels.ts, 그림은 visuals.ts(타입마다 아이콘 하나 + 톤 넷 — 무슨 일인지 글자를 읽기 전에 보인다).
 * 안 읽음은 왼쪽 점(primary — 텍스트 링크·활성과 같은 뜻의 색), 아이콘 원의 가운데 높이에 선다.
 */
export function NotificationRow({ notification, compact = false, read }: Props) {
    const unread = read === undefined ? notification.readAt === null : !read
    const label = notificationLabel(notification)
    const visual = notificationVisual(notification)
    const roomLine = notificationTitleLine(notification.payload)

    return (
        // w-full — 드롭다운의 항목은 flex라 줄이 내용 폭으로 줄어든다(시각이 줄마다 다른 자리에 섰다)
        <div className="flex w-full min-w-0 items-start gap-2.5">
            <span aria-hidden className="flex h-8 shrink-0 items-center">
                <span className={cn('size-1.5 rounded-full', unread ? 'bg-primary' : 'bg-transparent')} />
            </span>
            <EventIcon icon={visual.icon} tone={visual.tone} />
            <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-baseline justify-between gap-2">
                    <p className={cn('text-body2 truncate', unread ? 'font-semibold text-foreground' : 'font-medium text-foreground')}>
                        {label.title}
                    </p>
                    <time className="text-caption text-foreground shrink-0" dateTime={notification.createdAt}>
                        {formatRelativeTime(notification.createdAt)}
                    </time>
                </div>
                {/* 줄바꿈을 그대로 그린다 — 「매칭 변경」은 문장 아래에 바뀐 항목마다 「전 → 후」 한 줄이 선다(0165). 코트 이름은 사용자가 적은 글이라 `wrap-anywhere` */}
                <p className={cn('text-caption text-foreground break-keep wrap-anywhere whitespace-pre-line', compact && 'line-clamp-2')}>{label.body}</p>
                {roomLine && <p className="text-caption text-foreground truncate">{roomLine}</p>}
            </div>
        </div>
    )
}
