'use server'

import { refresh } from 'next/cache'

import { callRpc, LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { parseFriendState, type FriendCandidate } from '@/lib/friends/friend'
import { gameErrorMessage } from '@/lib/games/errors'
import { memberLabel } from '@/lib/profile/mask-name'
import { createClient } from '@/lib/supabase/server'

/**
 * 친구 요청(0144) — 상대에게 알림이 간다. `status` = `requested`(보냈다) | `friends`(상대의 요청이 와 있어 바로 친구가 됐다 · 이미 친구였다).
 * 탈퇴 · 차단은 한 문구다(`friend_not_allowed` — 차단 사실이 드러나지 않게).
 */
export async function requestFriendAction(userId: string): Promise<ActionResult & { status?: string }> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { data, error } = await supabase.rpc('request_friend', { p_user_id: userId })
    if (error) return { error: gameErrorMessage(error.message, '친구 요청을 보내지 못했습니다.') }
    refresh()
    return { error: null, status: data ?? undefined }
}

/**
 * 친구 찾기(0157) — 닉네임 · 이름으로 회원을 찾는다(2자 이상 · 15건 · 10분에 60번). 본인 · 탈퇴 · 차단한 사이는 결과에 없다.
 * **읽기인데 액션인 까닭**: 이름을 서버에서 가려 「닉네임(김*수)」만 브라우저로 보낸다(브라우저가 직접 조회하면 응답에 실명이 남는다).
 * 화면을 다시 그리지 않는다 — 결과는 부른 쪽의 상태다.
 */
export async function searchFriendCandidatesAction(query: string): Promise<ActionResult & { candidates?: FriendCandidate[] }> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { data, error } = await supabase.rpc('search_friends_candidates', { p_query: query })
    if (error) return { error: gameErrorMessage(error.message, '회원을 검색하지 못했습니다.') }
    const candidates = (data ?? []).map((row): FriendCandidate => ({
        id: row.user_id, label: memberLabel({ name: row.name, nickname: row.nickname }), nickname: row.nickname ?? '',
        profileImage: row.profile_image ?? undefined, state: parseFriendState(row.state), accepts: row.accepts,
    }))
    return { error: null, candidates }
}

/** 받은 요청에 답한다 — 수락이면 서로 친구(요청한 사람에게 알림), 거절이면 요청만 지운다(알리지 않는다) */
export async function respondFriendRequestAction(userId: string, accept: boolean): Promise<ActionResult> {
    return callRpc(
        (s) => s.rpc('respond_friend_request', { p_user_id: userId, p_accept: accept }),
        accept ? '친구를 맺지 못했습니다.' : '친구 요청을 거절하지 못했습니다.',
    )
}

/** 보낸 요청 취소 — 알리지 않는다 */
export async function cancelFriendRequestAction(userId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('cancel_friend_request', { p_user_id: userId }), '요청을 취소하지 못했습니다.')
}

/** 친구 해제 — 서로의 목록에서 빠진다. 알리지 않는다 */
export async function removeFriendAction(userId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('remove_friend', { p_user_id: userId }), '친구에서 빼지 못했습니다.')
}

/** 내 정보의 「친구 요청 받기」(0147) — 끄면 새 요청을 받지 않는다(내가 보내는 요청 · 이미 온 요청 · 친구 사이는 그대로) */
export async function setFriendPolicyAction(open: boolean): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { error } = await supabase.from('users').update({ friend_policy: open ? 'all' : 'none' }).eq('id', user.id)
    if (error) return { error: '설정을 바꾸지 못했습니다.' }
    refresh()
    return { error: null }
}
