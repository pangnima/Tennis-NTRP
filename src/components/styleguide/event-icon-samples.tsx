import { CalendarX, CircleCheck, MessageCircle, Wallet } from 'lucide-react'
import type { ElementType } from 'react'

import { EventIcon } from '@/components/common/event-icon'
import { MatchCommentRow } from '@/components/matches/comments/match-comment-row'
import { NotificationRow } from '@/components/notifications/notification-row'
import { EVENT_TONES, type EventTone } from '@/lib/design/event-visual'
import { LIST_CARD, TYPO } from '@/lib/design/tokens'
import { FIXTURE_VIEWER_ID } from '@/lib/guide/fixtures'
import { SYSTEM_COMMENT_EVENTS, type MatchComment } from '@/lib/matches/comments'
import { cn } from '@/lib/utils'
import { NOTIFICATION_TYPES, type Notification, type NotificationPayload } from '@/types'

const AT = '2026-12-11T09:00:00+09:00'
const TONE_ICON: Record<EventTone, ElementType> = { attention: Wallet, done: CircleCheck, danger: CalendarX, neutral: MessageCircle }

const SNAPSHOT: NotificationPayload = {
    playedAt: '2026-12-12', playedTime: '10:00', durationMinutes: 120, matchType: 'men_doubles',
    courtName: '올림픽공원', actorName: '남자13', amount: 12000,
}

/** 타입마다 한 줄 + 정산의 두 사건(시작·정산 완료) — 처음 셋은 안 읽음으로 그려 점의 자리를 함께 본다 */
type Seed = Pick<Notification, 'type' | 'payload'>
const NOTIFICATIONS: Notification[] = NOTIFICATION_TYPES.flatMap((type): Seed[] =>
    type === 'match_settlement'
        ? [{ type, payload: { ...SNAPSHOT, event: 'started' } }, { type, payload: { ...SNAPSHOT, event: 'paid' } }]
        : [{ type, payload: SNAPSHOT }],
).map((n, i) => ({
    ...n, id: `fixture-notification-${i}`, matchId: 'fixture-match-1', gameId: null, actorUserId: null,
    createdAt: AT, readAt: i < 3 ? null : AT,
}))

const HUMAN_COMMENT: MatchComment = {
    id: 'fixture-comment-user', kind: 'user', body: '계좌 복사해서 보냈습니다!', payload: {}, createdAt: AT,
    author: { id: FIXTURE_VIEWER_ID, name: '남자10', nickname: 'man10', deleted: false },
}
const SYSTEM_COMMENTS: MatchComment[] = SYSTEM_COMMENT_EVENTS.map((event) => ({
    id: `fixture-comment-${event}`, kind: 'system', event, author: null, createdAt: AT,
    payload: { actorName: '남자13', name: '여자03', amount: 12000 },
}))

/**
 * 사건 아이콘 견본 — 톤 넷 + 알림 전부 + 자동 댓글 전부를 실제 줄(`NotificationRow`·`MatchCommentRow`)로 그린다.
 * 사건을 하나씩 일으키지 않고도 라이트·다크에서 한 번에 본다. 견본이라 누를 수 없다(`inert`).
 */
export function EventIconSamples() {
    return (
        <div className="space-y-3">
            <div className={LIST_CARD}>
                {EVENT_TONES.map((row) => (
                    <div key={row.tone} className="grid items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[8rem_6rem_minmax(0,1fr)]">
                        <code className={TYPO.label}>{row.tone}</code>
                        <span className="flex items-center gap-2">
                            <EventIcon icon={TONE_ICON[row.tone]} tone={row.tone} />
                            <EventIcon icon={TONE_ICON[row.tone]} tone={row.tone} size="sm" />
                        </span>
                        <span className={cn(TYPO.caption, 'break-keep')}><strong className="font-medium text-foreground">{row.name}</strong> · {row.use}</span>
                    </div>
                ))}
            </div>
            <div inert className="grid gap-3 lg:grid-cols-2 lg:items-start">
                <div className={LIST_CARD}>
                    {NOTIFICATIONS.map((n) => (
                        <div key={n.id} className="px-4 py-3"><NotificationRow notification={n} /></div>
                    ))}
                </div>
                <div className={LIST_CARD}>
                    <ul className="divide-y divide-border">
                        <MatchCommentRow comment={HUMAN_COMMENT} canDelete={false} />
                        {SYSTEM_COMMENTS.map((c) => <MatchCommentRow key={c.id} comment={c} canDelete={false} />)}
                    </ul>
                </div>
            </div>
        </div>
    )
}
