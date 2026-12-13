'use server'

import { revalidatePath } from 'next/cache'

import { callRpc, LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { validateMessage } from '@/lib/messages/message'
import { createClient } from '@/lib/supabase/server'

/** 쪽지 보내기 — 받는 쪽에 알림 1건(대화마다 안 읽은 것 하나) */
export async function sendMessageAction(toUserId: string, body: string): Promise<ActionResult> {
    const invalid = validateMessage(body)
    if (invalid) return { error: invalid }
    return callRpc((s) => s.rpc('send_message', { p_to: toUserId, p_body: body.trim() }), '쪽지를 보내지 못했습니다.')
}

/** 대화를 열면 읽음 — 그 대화의 알림도 함께 읽음이 된다. 실패해도 화면은 그대로다(다음에 열 때 다시 시도) */
export async function markConversationReadAction(peerId: string): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { error } = await supabase.rpc('mark_conversation_read', { p_peer: peerId })
    if (error) return { error: '읽음 처리에 실패했습니다.' }
    revalidatePath('/', 'layout')
    return { error: null }
}

/** 내 정보의 「쪽지 받기」 — 끄면 받지도 보내지도 않는다 */
export async function setMessagePolicyAction(open: boolean): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { error } = await supabase.from('users').update({ message_policy: open ? 'all' : 'none' }).eq('id', user.id)
    if (error) return { error: '설정을 바꾸지 못했습니다.' }
    revalidatePath('/', 'layout')
    return { error: null }
}
