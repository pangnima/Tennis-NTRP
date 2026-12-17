'use server'

import { refresh } from 'next/cache'

import { callRpc, LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { validatePost, type PostInput } from '@/lib/community/post'
import { gameErrorMessage } from '@/lib/games/errors'
import { validateComment } from '@/lib/matches/comments'
import { validateMatchPassword } from '@/lib/matches/password'
import { createClient } from '@/lib/supabase/server'

/** 글쓰기 — 저장하면 그 글로 간다(`postId`) */
export async function createPostAction(input: PostInput): Promise<ActionResult & { postId?: string }> {
    const invalid = validatePost(input)
    if (invalid) return { error: invalid }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const { data, error } = await supabase.rpc('create_post', {
        p_category: input.category,
        p_title: input.title.trim(),
        p_body: input.body.trim(),
        p_match_id: input.matchId,
        p_password: input.secret ? input.password : null,
    })
    if (error) return { error: gameErrorMessage(error.message, '글을 올리지 못했습니다.') }
    // 쓰고 나면 그 글로 간다 — 지금 화면만 다시 그린다(12-17 3단계)
    refresh()
    return { error: null, postId: data }
}

/** 글 고치기 — `wasSecret`이면 비밀번호를 비워 둘 수 있다(지금 것을 그대로 쓴다) */
export async function updatePostAction(postId: string, input: PostInput, wasSecret: boolean): Promise<ActionResult> {
    const invalid = validatePost(input, wasSecret)
    if (invalid) return { error: invalid }
    return callRpc((s) => s.rpc('update_post', {
        p_post_id: postId,
        p_category: input.category,
        p_title: input.title.trim(),
        p_body: input.body.trim(),
        p_match_id: input.matchId,
        p_secret: input.secret,
        p_password: input.secret && input.password ? input.password : null,
    }), '글을 고치지 못했습니다.')
}

export async function deletePostAction(postId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('delete_post', { p_post_id: postId }), '글을 지우지 못했습니다.')
}

type UnlockResult = { status?: string } | null

/** 비밀글 열기 — 틀리면 DB가 예외 대신 status를 돌려준다(시도 횟수가 되돌아가지 않게) */
export async function unlockPostAction(postId: string, password: string): Promise<ActionResult> {
    const invalid = validateMatchPassword(password)
    if (invalid) return { error: invalid }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const { data, error } = await supabase.rpc('unlock_post', { p_post_id: postId, p_password: password })
    if (error) return { error: gameErrorMessage(error.message, '글을 열지 못했습니다.') }
    if ((data as UnlockResult)?.status !== 'unlocked') return { error: '비밀번호가 맞지 않습니다.' }
    refresh()
    return { error: null }
}

export async function addPostCommentAction(postId: string, body: string): Promise<ActionResult> {
    const invalid = validateComment(body)
    if (invalid) return { error: invalid }
    return callRpc((s) => s.rpc('add_post_comment', { p_post_id: postId, p_body: body.trim() }), '댓글을 등록하지 못했습니다.')
}

export async function deletePostCommentAction(commentId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('delete_post_comment', { p_comment_id: commentId }), '댓글을 지우지 못했습니다.')
}
