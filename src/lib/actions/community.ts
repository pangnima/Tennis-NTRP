'use server'

import { refresh } from 'next/cache'

import { callRpc, LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { validatePost, type PostInput } from '@/lib/community/post'
import { POST_IMAGE_BUCKET, postImagesError } from '@/lib/community/post-images'
import { gameErrorMessage } from '@/lib/games/errors'
import { validateComment } from '@/lib/matches/comments'
import { validateMatchPassword } from '@/lib/matches/password'
import { createClient } from '@/lib/supabase/server'

/**
 * 글쓰기 — 저장하면 그 글로 간다(`postId`). `imagePaths` = 브라우저가 먼저 올려 둔 사진의 경로(0142).
 * 사진을 붙이지 못하면 방금 만든 글을 지우고 거절한다 — 사진 없는 글이 올라간 채 폼에 남으면 다시 눌러 글이 둘이 된다.
 * `clubId`가 있으면 **클럽 글**(0153)이다 — 말머리는 일반 · 공지뿐이고 비밀글 · 매칭 붙이기가 없다(자격은 DB `create_club_post`가 본다).
 * 오픈 스위치가 꺼진 배포에서는 거절한다(`lib/clubs/open.ts`).
 */
export async function createPostAction(
    input: PostInput, imagePaths: string[], requestKey: string, clubId: string | null = null,
): Promise<ActionResult & { postId?: string }> {
    if (clubId && !CLUBS_OPEN) return { error: '클럽은 아직 열리지 않았습니다.' }
    const invalid = validatePost(input)
    if (invalid) return { error: invalid }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const badImages = postImagesError(imagePaths, user.id)
    if (badImages) return { error: badImages }

    // 요청 키(0148) — 응답만 끊긴 [올리기]를 다시 눌러도 글은 하나다(두 번째는 처음 만든 글의 id가 온다)
    const text = { p_request_key: requestKey, p_category: input.category, p_title: input.title.trim(), p_body: input.body.trim() }
    const { data, error } = clubId
        ? await supabase.rpc('create_club_post_once', { ...text, p_club_id: clubId })
        : await supabase.rpc('create_post_once', { ...text, p_match_id: input.matchId, p_password: input.secret ? input.password : null })
    if (error) return { error: gameErrorMessage(error.message, '글을 올리지 못했습니다.') }
    if (imagePaths.length > 0) {
        const images = await supabase.rpc('set_post_images', { p_post_id: data, p_paths: imagePaths })
        if (images.error) {
            await supabase.rpc('delete_post', { p_post_id: data })
            return { error: gameErrorMessage(images.error.message, '사진을 붙이지 못해 글을 올리지 못했습니다.') }
        }
    }
    // 쓰고 나면 그 글로 간다 — 지금 화면만 다시 그린다(12-17 3단계)
    refresh()
    return { error: null, postId: data }
}

/**
 * 글 고치기 — `wasSecret`이면 비밀번호를 비워 둘 수 있다(지금 것을 그대로 쓴다).
 * `imagePaths` = 고친 뒤 남길 사진 전부(0142, null이면 사진을 건드리지 않는다). 빠진 사진의 파일은 여기서 지운다.
 */
export async function updatePostAction(postId: string, input: PostInput, wasSecret: boolean, imagePaths: string[] | null = null): Promise<ActionResult> {
    const invalid = validatePost(input, wasSecret)
    if (invalid) return { error: invalid }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const badImages = imagePaths ? postImagesError(imagePaths, user.id) : null
    if (badImages) return { error: badImages }

    const { error } = await supabase.rpc('update_post', {
        p_post_id: postId,
        p_category: input.category,
        p_title: input.title.trim(),
        p_body: input.body.trim(),
        p_match_id: input.matchId,
        p_secret: input.secret,
        p_password: input.secret && input.password ? input.password : null,
    })
    if (error) return { error: gameErrorMessage(error.message, '글을 고치지 못했습니다.') }
    if (imagePaths) {
        const images = await supabase.rpc('set_post_images', { p_post_id: postId, p_paths: imagePaths })
        if (images.error) return { error: gameErrorMessage(images.error.message, '글은 고쳤지만 사진을 바꾸지 못했습니다.') }
        await removeImageFiles(supabase, images.data ?? [])
    }
    refresh()
    return { error: null }
}

/** 글 지우기 — 붙어 있던 사진 파일도 지운다(내 폴더의 것만 지워진다 — 관리자 · 클럽 운영진이 지운 남의 글의 파일은 남는다, 0142 · 0153) */
export async function deletePostAction(postId: string): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const { data: body } = await supabase.from('post_bodies').select('image_paths').eq('post_id', postId).maybeSingle()
    const { error } = await supabase.rpc('delete_post', { p_post_id: postId })
    if (error) return { error: gameErrorMessage(error.message, '글을 지우지 못했습니다.') }
    await removeImageFiles(supabase, body?.image_paths ?? [])
    refresh()
    return { error: null }
}

/** 글에서 빠진 사진의 파일 지우기 — best-effort(실패해도 글의 저장·삭제는 끝난 일이다) */
async function removeImageFiles(supabase: Awaited<ReturnType<typeof createClient>>, paths: string[]): Promise<void> {
    if (paths.length > 0) await supabase.storage.from(POST_IMAGE_BUCKET).remove(paths)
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

export async function addPostCommentAction(postId: string, body: string, requestKey: string): Promise<ActionResult> {
    const invalid = validateComment(body)
    if (invalid) return { error: invalid }
    return callRpc((s) => s.rpc('add_post_comment_once', { p_request_key: requestKey, p_post_id: postId, p_body: body.trim() }), '댓글을 등록하지 못했습니다.')
}

/** 답글 — 원댓글에만 단다(한 단계, 0141). 원댓글을 볼 수 없으면 DB가 `comment_not_found`로 막는다 */
export async function addPostReplyAction(parentId: string, body: string, requestKey: string): Promise<ActionResult> {
    const invalid = validateComment(body)
    if (invalid) return { error: invalid }
    return callRpc((s) => s.rpc('add_post_reply_once', { p_request_key: requestKey, p_parent_id: parentId, p_body: body.trim() }), '답글을 등록하지 못했습니다.')
}

export async function deletePostCommentAction(commentId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('delete_post_comment', { p_comment_id: commentId }), '댓글을 지우지 못했습니다.')
}
