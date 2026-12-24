'use server'

import { refresh } from 'next/cache'

import { callRpc, LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { validateMessage } from '@/lib/messages/message'
import { createClient } from '@/lib/supabase/server'

/** 쪽지 보내기 — 받는 쪽에 알림 1건(대화마다 안 읽은 것 하나). 같은 요청 키는 한 번만 보낸다(0148) */
export async function sendMessageAction(toUserId: string, body: string, requestKey: string): Promise<ActionResult> {
    const invalid = validateMessage(body)
    if (invalid) return { error: invalid }
    return callRpc((s) => s.rpc('send_message_once', { p_request_key: requestKey, p_to: toUserId, p_body: body.trim() }), '쪽지를 보내지 못했습니다.')
}

/**
 * 대화를 열면 읽음 — 그 대화의 알림도 함께 읽음이 된다. 실패해도 화면은 그대로다(다음에 열 때 다시 시도).
 * 다시 그리기는 `refresh()` 하나(12-17 3단계) — 예 전에는 `revalidatePath('/', 'layout')`(전역 무효화)이고
 * 클라이언트가 또 `router.refresh()`를 불러 대화를 열 때마다 같은 화면을 3번 그렸다. 지금은 지금 화면만 한 번,
 * 그 한 번이 헤더의 편지 점과 종까지 함께 맞춘다.
 */
export async function markConversationReadAction(peerId: string): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { error } = await supabase.rpc('mark_conversation_read', { p_peer: peerId })
    if (error) return { error: '읽음 처리에 실패했습니다.' }
    refresh()
    return { error: null }
}

/** 내 정보의 「쪽지 받기」 — 끄면 받지도 보내지도 않는다 */
export async function setMessagePolicyAction(open: boolean): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { error } = await supabase.from('users').update({ message_policy: open ? 'all' : 'none' }).eq('id', user.id)
    if (error) return { error: '설정을 바꾸지 못했습니다.' }
    refresh()
    return { error: null }
}
