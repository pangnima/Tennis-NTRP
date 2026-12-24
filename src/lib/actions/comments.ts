'use server'

import { callRpc } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { validateComment } from '@/lib/matches/comments'

/** 댓글 쓰기 — 참가 회원만(DB가 판정). 다른 참가자에게 알림이 간다(매칭마다 안 읽은 알림 1건) */
export async function addMatchCommentAction(matchId: string, body: string, requestKey: string): Promise<ActionResult> {
    const invalid = validateComment(body)
    if (invalid) return { error: invalid }
    return callRpc((s) => s.rpc('add_match_comment_once', { p_request_key: requestKey, p_match_id: matchId, p_body: body.trim() }), '댓글을 등록하지 못했습니다.')
}

/** 댓글 지우기 — 작성자와 호스트 */
export async function deleteMatchCommentAction(commentId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('delete_match_comment', { p_comment_id: commentId }), '댓글을 지우지 못했습니다.')
}
