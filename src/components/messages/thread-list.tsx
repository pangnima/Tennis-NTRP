'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * 대화 칸 — 쪽지 목록을 담는 그릇이고, **좁은 화면에서는 이 칸이 스스로 스크롤한다**(남는 높이를 다 쓴다).
 * 그래서 입력 칸은 늘 대화 아래·하단 탭 바로 위에 서고, 대화가 길어도 답장하려고 끝까지 내리지 않는다(12-15).
 * 넓은 화면은 예전 그대로 — 목록이 길면 셸(`<main>`)이 스크롤한다(`max-md:`만 붙는다).
 *
 * 열면 **맨 아래(가장 최근 쪽지)로** 내린다. 셸이 스크롤하는 곳은 `<main>` 하나라서(window가 아니다)
 * 화면을 옮겨 와도 지난번 스크롤 자리가 그대로 남는다 — 대화는 최신 쪽지가 답장의 자리다.
 * 다시 내리는 때는 `lastId`가 바뀔 때뿐이다(쪽지를 보내면 마지막 쪽지가 바뀐다).
 * **[이전 쪽지 더 보기]는 `lastId`를 바꾸지 않는다**(앞쪽에 붙는다) — 보던 자리를 지킨다.
 */
export function ThreadList({ lastId, children }: { lastId: string | null; children: ReactNode }) {
    const list = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const el = list.current
        if (!el) return
        el.scrollTop = el.scrollHeight
        // 넓은 화면은 이 칸이 스크롤하지 않는다 — 셸이 스크롤한다
        const shell = el.closest('main')
        if (shell) shell.scrollTop = shell.scrollHeight
    }, [lastId])
    return (
        <div ref={list} className="max-md:min-h-0 max-md:flex-1 max-md:overflow-y-auto">
            {children}
        </div>
    )
}
