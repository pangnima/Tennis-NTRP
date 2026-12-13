'use server'

import { callRpc } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'

/** 차단 · 차단 해제 — 차단하면 서로의 글·댓글이 안 보이고 쪽지를 주고받을 수 없다(매칭 참가·매칭룸 댓글은 그대로) */
export async function setUserBlockAction(userId: string, blocked: boolean): Promise<ActionResult> {
    return callRpc((s) => s.rpc('set_user_block', { p_user_id: userId, p_blocked: blocked }), blocked ? '차단하지 못했습니다.' : '차단을 풀지 못했습니다.')
}
