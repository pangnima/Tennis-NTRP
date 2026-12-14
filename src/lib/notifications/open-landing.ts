import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { mapNotificationRow } from '@/lib/queries/notifications'
import type { Database } from '@/types/supabase'

import { notificationHref } from './labels'

const NOTIFICATIONS_PATH = '/me/notifications'

/** 알림 열기 주소 — `/me/notifications/open/<id>`(`notificationOpenPath`) */
const OPEN_PATH = /^\/me\/notifications\/open\/([0-9a-f-]{36})$/i

/**
 * 휴대폰 알림을 누른 뒤의 일(PWA 2단계) — 그 알림을 **읽음으로 바꾸고** 갈 곳을 돌려준다.
 * 읽음이 되어야 다음 사건이 다시 울린다(대화마다·글마다 안 읽은 알림 1건 — 0119·0126·0127).
 * 내 알림이 아니거나 없으면 알림 목록 — RLS가 남의 행을 가리고 `mark_notifications_read`도 내 행만 고친다.
 */
export async function openNotification(supabase: SupabaseClient<Database>, userId: string, id: string): Promise<string> {
    const { data: row } = await supabase.from('notifications').select('*').eq('id', id).eq('user_id', userId).maybeSingle()
    if (!row) return NOTIFICATIONS_PATH
    if (!row.read_at) await supabase.rpc('mark_notifications_read', { p_ids: [id] })
    return notificationHref(mapNotificationRow(row))
}

/**
 * 로그인 직후의 착지가 알림 열기 주소면 액션이 직접 읽음 처리하고 진짜 목적지를 돌려준다(아니면 null).
 * 서버 액션의 `redirect()`를 라우트 핸들러 주소로 보내면 주소창에 핸들러 주소가 남는다 — `invite-landing.ts`와 같은 이유.
 */
export async function resolveNotificationLanding(supabase: SupabaseClient<Database>, userId: string, next: string): Promise<string | null> {
    const id = OPEN_PATH.exec(next)?.[1]
    return id ? openNotification(supabase, userId, id) : null
}
