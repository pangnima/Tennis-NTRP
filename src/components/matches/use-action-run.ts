'use client'

import { useRouter } from 'next/navigation'
import type { ActionResult } from '@/lib/actions/result'
import { reachable } from '@/lib/feedback/reachable'


/**
 * 매칭 화면의 버튼들이 같이 쓰는 실행기 — 액션이 실패하면 문구를 돌려주고, 성공하면 `after`가 있으면 그리로 이동한다.
 * `ConfirmButton`의 onConfirm이 이 반환값(문구 | null)을 그대로 받는다.
 *
 * **여기서 `router.refresh()`를 부르지 않는다**(12-17 3단계 — `docs/perf/navigation-latency.md` 4.2). 다시 그리기는
 * 액션이 서버에서 `refresh()`로 한 번 한다 — 둘 다 부르면 같은 화면이 두 번 그려졌다.
 */
export function useActionRun() {
    const router = useRouter()
    return async (action: () => Promise<ActionResult>, after?: string): Promise<string | null> => {
        // 닿지 못하면(연결 끊김) 예외가 화면 전체의 오류 경계로 올라간다 — 그 자리의 문구로 바꾼다(`lib/feedback/reachable.ts`)
        const result = await reachable(action)
        if (result.error) return result.error
        if (after) router.push(after)
        return null
    }
}
