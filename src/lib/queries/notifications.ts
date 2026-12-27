import 'server-only'

import { cache } from 'react'
import type { Notification, NotificationPayload, NotificationType } from '@/types'
import type { Database } from '@/types/supabase'
import { withActorLabel } from '@/lib/notifications/actor-label'
import { parseMutedGroups, type PushGroupKey } from '@/lib/notifications/prefs'
import { fetchMemberLabels } from '@/lib/queries/member-labels'
import { createClient } from '@/lib/supabase/server'

type Row = Database['public']['Tables']['notifications']['Row']

/** 헤더 종 아이콘이 받는 한 벌 — 안 읽은 수 + 최근 N건 */
export type NotificationInbox = { unreadCount: number; recent: Notification[] }

export const INBOX_RECENT_LIMIT = 10
export const LIST_LIMIT = 50

export function mapNotificationRow(row: Row): Notification {
    return {
        id: row.id,
        type: row.type as NotificationType,
        matchId: row.match_id,
        gameId: row.game_id,
        actorUserId: row.actor_user_id,
        // DB CHECK가 object임을 보장한다(0094) — 키는 `send_notifications`가 넣은 것뿐(매칭 스냅샷 + actorName 등)
        payload: (row.payload ?? {}) as NotificationPayload,
        createdAt: row.created_at,
        readAt: row.read_at,
    }
}

/**
 * 헤더용 받은 편지함(Week 71). `(main)` 레이아웃이 페이지마다 한 번 부른다 — React cache라 같은 요청 안에서는 한 벌.
 * RLS(`notifications_select`)가 본인 행으로 좁히므로 user_id 조건은 방어적 중복이다.
 */
export const fetchNotificationInbox = cache(async (userId: string): Promise<NotificationInbox> => {
    const supabase = await createClient()
    const [countRes, recentRes] = await Promise.all([
        supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('read_at', null),
        supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(INBOX_RECENT_LIMIT),
    ])
    return {
        unreadCount: countRes.count ?? 0,
        recent: await labelNotifications(supabase, (recentRes.data ?? []).map(mapNotificationRow), userId),
    }
})

/** 행위자 이름을 라벨로(12-15 밤 — `withActorLabel`). 종·목록은 클라이언트로 가므로 실명을 싣지 않는다 */
async function labelNotifications(supabase: Awaited<ReturnType<typeof createClient>>, list: Notification[], viewerId: string): Promise<Notification[]> {
    const labels = await fetchMemberLabels(supabase, list.map((n) => n.actorUserId), viewerId)
    return list.map((n) => ({ ...n, payload: withActorLabel(n.payload, n.actorUserId, labels) }))
}

/**
 * 내 계정에 휴대폰 알림을 켠 기기가 하나라도 있나(0135 `has_push_subscription`) — 매칭룸의 경고문이 읽는다.
 * 이 기기가 아니라 **계정**을 본다: 휴대폰에서 켜 두었으면 PC로 매칭룸을 열어도 경고하지 않는다. 조회가 실패하면 경고하지 않는다.
 */
export async function fetchHasPushDevice(): Promise<boolean> {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('has_push_subscription')
    return error ? true : data === true
}

/**
 * 내가 휴대폰 알림을 끈 묶음(0162 `get_my_push_muted_groups`) — 내 정보의 「받을 알림」이 읽는다.
 * 그 칸은 본인도 테이블에서 읽지 못한다(컬럼 권한 — 끈 사실은 본인만 안다). 조회가 실패하면 「전부 받는다」로 그린다.
 */
export async function fetchMyPushMutedGroups(): Promise<PushGroupKey[]> {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_my_push_muted_groups')
    return error ? [] : parseMutedGroups(data)
}

/** `/me/notifications` 전체 목록 — 최근 50건 */
export const fetchNotificationList = cache(async (userId: string): Promise<Notification[]> => {
    const supabase = await createClient()
    const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(LIST_LIMIT)
    return labelNotifications(supabase, (data ?? []).map(mapNotificationRow), userId)
})
