'use client'

import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'
import { useNavigate } from '@/components/common/navigation-feedback'
import { Bell } from 'lucide-react'
import type { Notification } from '@/types'
import { DropdownMenu, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { NotificationMenu } from '@/components/notifications/notification-menu'
import type { NotificationInbox } from '@/lib/queries/notifications'
import { markNotificationsReadAction } from '@/lib/actions/notifications'
import { notificationHref } from '@/lib/notifications/labels'
import { cn } from '@/lib/utils'

type Props = { inbox: NotificationInbox }

/**
 * 헤더 종 아이콘(Week 71) — "일어난 일"의 창구. 숫자 뱃지("내가 할 일")는 두지 않는다.
 * 읽음은 낙관적으로 먼저 그린다 — 새 props(서버 정본)가 오면 로컬 상태를 비운다.
 * **전체 읽음만** 액션이 지금 화면을 다시 그린다(`redraw`) — 한 건 읽고 떠나는 자리는 그리지 않는다(12-17 3단계).
 */
export function NotificationBell({ inbox }: Props) {
    const [, startTransition] = useTransition()
    const navigate = useNavigate()
    const [readIds, setReadIds] = useState<ReadonlySet<string>>(() => new Set())
    const [allRead, setAllRead] = useState(false)
    // 새 props(서버 정본)가 오면 낙관적 상태를 렌더 중에 비운다 — effect로 하면 한 프레임 낡은 값이 보인다
    const [seenInbox, setSeenInbox] = useState(inbox)
    if (seenInbox !== inbox) {
        setSeenInbox(inbox)
        setReadIds(new Set())
        setAllRead(false)
    }

    const locallyRead = inbox.recent.filter((n) => n.readAt === null && readIds.has(n.id)).length
    const unreadCount = allRead ? 0 : Math.max(0, inbox.unreadCount - locallyRead)

    const open = (n: Notification) => {
        if (n.readAt === null && !readIds.has(n.id)) {
            setReadIds((prev) => new Set(prev).add(n.id))
            startTransition(async () => {
                // 읽음 처리가 닿지 못해도 이동은 그대로 간다 — 예외를 화면 오류로 올리지 않는다
                await reachable(() => markNotificationsReadAction([n.id]))
            })
        }
        navigate(notificationHref(n))
    }

    const readAll = () => {
        setAllRead(true)
        startTransition(async () => {
            // 실패했으면 0건으로 보이게 두지 않는다 — 다음 화면에서 되살아나 「읽었는데 또」가 된다
            const result = await reachable(() => markNotificationsReadAction(undefined, { redraw: true }))
            if (result.error) {
                setAllRead(false)
                notify.info(result.error)
            }
        })
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={unreadCount > 0 ? `알림 ${unreadCount}건` : '알림'}
                className="relative inline-flex p-2 rounded-md pointer-coarse:after:absolute pointer-coarse:after:-inset-1 pointer-coarse:after:content-[''] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
                <Bell className="size-5" />
                {unreadCount > 0 && (
                    <span
                        className={cn(
                            'absolute -top-0.5 -right-0.5 min-w-[1.125rem] h-[1.125rem] px-1 rounded-full',
                            'bg-spot-solid text-spot-foreground text-micro font-semibold leading-[1.125rem] text-center tabular-nums',
                        )}
                    >
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </DropdownMenuTrigger>
            <NotificationMenu recent={inbox.recent} readIds={readIds} unreadCount={unreadCount} onOpen={open} onReadAll={readAll} />
        </DropdownMenu>
    )
}
