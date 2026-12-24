'use client'

import { useRef } from 'react'

import { UNREACHABLE_MESSAGE } from '@/lib/feedback/reachable'
import { requestKeyFor, type RequestKey } from '@/lib/games/request-key'

/**
 * 폼의 **요청 키**(0145 · 0148) — 저장은 됐는데 응답만 끊긴 제출을 다시 눌러도 한 번만 들어가게 한다.
 *   · `keyFor(body)` — 이번 제출의 키. 직전 제출과 내용이 같으면 같은 키(서버가 처음의 결과를 돌려준다)
 *   · `settle(error)` — 결과를 받은 뒤 부른다. **서버가 답했으면**(성공이든 거절이든) 키를 버린다 —
 *     같은 글자의 댓글을 일부러 두 번 다는 것은 새 제출이다. 닿지 못했을 때(`UNREACHABLE_MESSAGE`)만 키를 지켜 다음 누름이 같은 키로 간다
 */
export function useRequestKey() {
    const last = useRef<RequestKey | null>(null)
    return {
        keyFor(body: string): string {
            last.current = requestKeyFor(last.current, body)
            return last.current.key
        },
        settle(error: string | null) {
            if (error !== UNREACHABLE_MESSAGE) last.current = null
        },
    }
}
