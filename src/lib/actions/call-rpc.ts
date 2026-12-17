import 'server-only'

import { refresh } from 'next/cache'

import type { ActionResult } from '@/lib/actions/result'
import { gameErrorMessage } from '@/lib/games/errors'
import { createClient } from '@/lib/supabase/server'

export const LOGIN_REQUIRED = '로그인이 필요합니다.'

type ServerClient = Awaited<ReturnType<typeof createClient>>

/**
 * 매칭 쪽 서버 액션의 공통 줄기 — 로그인 확인 → RPC → 오류 키를 문구로 → 지금 화면 다시 그리기.
 * 쓰기는 전부 RPC라 액션은 대개 이 한 줄이다(매칭·댓글·정산이 함께 쓴다).
 *
 * **다시 그리기는 `refresh()` 하나**(12-17 3단계 — `docs/perf/navigation-latency.md`).
 * 예전에는 `revalidatePath('/', 'layout')`이었다: 전역 무효화라 클라이언트의 프리패치 캐시를 통째로 버리고
 * (보이는 링크 전부가 다시 받는다) 액션이 부른 화면이 한 번 더, 클라이언트의 `router.refresh()`가 또 한 번 그려
 * **한 번의 조작에 같은 화면이 2~3번** 돌았다. 지금은 지금 화면의 동적 데이터만 다시 받는다.
 * 다른 화면은 동적 경로라 옮겨 갈 때 늘 새로 받는다(`staleTimes.dynamic` = 0) — 캐시를 미리 버릴 이유가 없다.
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
    refresh()
    return { error: null }
}
