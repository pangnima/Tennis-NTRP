import 'server-only'

import { revalidatePath } from 'next/cache'

import type { ActionResult } from '@/lib/actions/result'
import { gameErrorMessage } from '@/lib/games/errors'
import { createClient } from '@/lib/supabase/server'

export const LOGIN_REQUIRED = '로그인이 필요합니다.'

type ServerClient = Awaited<ReturnType<typeof createClient>>

/**
 * 매칭 쪽 서버 액션의 공통 줄기 — 로그인 확인 → RPC → 오류 키를 문구로 → 전체 다시 그리기.
 * 쓰기는 전부 RPC라 액션은 대개 이 한 줄이다(매칭·댓글·정산이 함께 쓴다).
 */
export async function callRpc(
    run: (supabase: ServerClient) => PromiseLike<{ error: { message: string } | null }>,
    fallback: string,
): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { error } = await run(supabase)
    if (error) return { error: gameErrorMessage(error.message, fallback) }
    revalidatePath('/', 'layout')
    return { error: null }
}
