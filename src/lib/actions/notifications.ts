'use server'

import { refresh } from 'next/cache'

import { callRpc } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { isPushGroupKey } from '@/lib/notifications/prefs'
import { createClient } from '@/lib/supabase/server'

/**
 * 알림 읽음 처리(Week 71). 쓰기는 RPC `mark_notifications_read`(0094)뿐 — 정책으로 UPDATE를 열지 않았다.
 * ids를 비우면 전부.
 *
 * **떠나는 자리에서는 다시 그리지 않는다**(12-17 3단계 — `docs/perf/navigation-latency.md`).
 * 알림을 눌러 다른 화면으로 가는 경우, 예전에는 이 액션이 `revalidatePath('/me/notifications')`로
 * 화면을 한 번 더 그린 뒤 클라이언트가 목적지로 이동해 **목적지가 2~3번** 그려졌다. 지금은 읽음만 남기고
 * 헤더의 종은 이미 낙관적으로 줄어 있으며, 목적지로 옮겨 가면 레이아웃도 새로 받는다(동적 경로).
 * 그 자리에 남는 경우(전체 읽음 · 목록에서 읽기)만 `redraw`로 한 번 다시 그린다 — 전역 무효화가 아니라
 * 지금 화면만이라 프리패치 캐시는 그대로다.
 */
export async function markNotificationsReadAction(ids?: string[], options: { redraw?: boolean } = {}): Promise<{ error: string | null }> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: '로그인이 필요합니다.' }

    const { error } = await supabase.rpc('mark_notifications_read', ids && ids.length > 0 ? { p_ids: ids } : {})
    if (error) return { error: '읽음 처리에 실패했습니다. 잠시 후 다시 시도해 주세요.' }

    if (options.redraw) refresh()
    return { error: null }
}

/**
 * 「받을 알림」의 스위치 하나(0162) — 휴대폰 알림을 묶음마다 끄고 켠다. 한 묶음씩 저장한다
 * (목록을 통째로 보내면 두 기기의 저장이 서로를 덮는다). 계정의 설정이라 모든 기기에 적용된다.
 */
export async function setPushGroupMutedAction(group: string, muted: boolean): Promise<ActionResult> {
    if (!isPushGroupKey(group)) return { error: '알 수 없는 알림 묶음입니다.' }
    return callRpc(
        (supabase) => supabase.rpc('set_push_group_muted', { p_group: group, p_muted: muted }),
        '설정을 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.',
    )
}
