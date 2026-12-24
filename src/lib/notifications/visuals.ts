import {
    Bell, CalendarCheck, CalendarClock, CalendarPlus, CalendarSync, CalendarX, ChartColumn, ClipboardList, ClipboardPen, DoorOpen, Hand, Hourglass, MailPlus,
    Mail, Megaphone, MessageCircle, MessageSquareText, ShieldCheck, Trash2, UserRoundCheck, UserRoundMinus, UserRoundPlus, UserRoundX, UsersRound,
} from 'lucide-react'

import type { EventVisual } from '@/lib/design/event-visual'
import { systemCommentVisual } from '@/lib/matches/comments'
import type { Notification, NotificationType } from '@/types'

/**
 * 알림의 그림 — 타입마다 아이콘 하나 + 톤(docs/design-system.md §6.4). 문구·링크는 `labels.ts`, 여기는 그림만.
 * 아이콘의 가족: 달력 = 매칭 · 클립보드 = 경기 기록(메뉴 「매칭 리스트」·「경기 결과」와 같은 그림) · 사람 = 명단.
 * 톤은 넷: 주의(내가 볼 일) · 완료(기다리던 일이 됐다) · 빠짐(없어졌거나 빠졌다) · 중립(그 밖의 소식).
 */
const VISUAL: Record<Exclude<NotificationType, 'match_settlement'>, EventVisual> = {
    match_added: { icon: MailPlus, tone: 'attention' },
    match_applied: { icon: Hand, tone: 'attention' },
    match_tomorrow: { icon: CalendarClock, tone: 'attention' },
    // 일정(0135) — 호스트가 일시·코트를 바꿨다 · 경기가 끝나 자동 확정까지 24시간이 남았다
    match_updated: { icon: CalendarSync, tone: 'attention' },
    match_ended: { icon: Hourglass, tone: 'attention' },
    match_approved: { icon: UserRoundCheck, tone: 'done' },
    match_declined: { icon: UserRoundX, tone: 'danger' },
    match_removed: { icon: DoorOpen, tone: 'danger' },
    match_deleted: { icon: CalendarX, tone: 'danger' },
    game_deleted: { icon: Trash2, tone: 'danger' },
    match_joined: { icon: UserRoundPlus, tone: 'neutral' },
    match_left: { icon: UserRoundMinus, tone: 'neutral' },
    match_confirmed: { icon: CalendarCheck, tone: 'neutral' },
    match_commented: { icon: MessageCircle, tone: 'neutral' },
    game_recorded: { icon: ClipboardList, tone: 'neutral' },
    game_updated: { icon: ClipboardPen, tone: 'neutral' },
    post_commented: { icon: MessageSquareText, tone: 'neutral' },
    message_received: { icon: Mail, tone: 'attention' },
    // 주간 리포트(0139) — 통계 메뉴와 같은 그림
    weekly_report: { icon: ChartColumn, tone: 'attention' },
    // 친구(0144) — 요청은 내가 답할 일, 수락은 기다리던 일
    friend_requested: { icon: UserRoundPlus, tone: 'attention' },
    friend_accepted: { icon: UserRoundCheck, tone: 'done' },
    // 클럽(0151) — 신청은 운영진이 답할 일, 자격은 기다리던 일(가입 승인 · 운영진 · 클럽장), 공지 · 매칭은 볼 일
    club_applied: { icon: UsersRound, tone: 'attention' },
    club_role: { icon: ShieldCheck, tone: 'done' },
    club_notice: { icon: Megaphone, tone: 'attention' },
    club_match: { icon: CalendarPlus, tone: 'attention' },
}

/** 모르는 타입(배포 순서가 어긋난 순간의 새 타입) — 화면을 깨지 않고 종으로 둔다 */
export const FALLBACK_VISUAL: EventVisual = { icon: Bell, tone: 'neutral' }

export function notificationVisual(n: Pick<Notification, 'type' | 'payload'>): EventVisual {
    // 정산 알림은 자동 댓글의 표를 그대로 읽는다 — 종에서 본 「정산 완료」와 댓글의 「정산 완료」가 같은 그림이다
    if (n.type === 'match_settlement') {
        return systemCommentVisual(n.payload.event === 'paid' ? 'payment_paid' : 'settlement_started') ?? FALLBACK_VISUAL
    }
    return VISUAL[n.type] ?? FALLBACK_VISUAL
}
