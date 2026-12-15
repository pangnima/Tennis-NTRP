'use client'

import { useEffect, useRef } from 'react'

/**
 * 대화를 열면 맨 아래(가장 최근 쪽지)로 내린다 — 셸이 스크롤하는 곳은 `<main>` 하나라서(window가 아니다)
 * 화면을 옮겨 와도 지난번 스크롤 자리가 그대로 남는다. 대화는 최신 쪽지가 답장의 자리다(12-15).
 *
 * 다시 내리는 때는 `lastId`가 바뀔 때뿐이다 — 쪽지를 보내면 화면이 새로 그려지며 마지막 쪽지가 바뀐다.
 * **[이전 쪽지 더 보기]는 `lastId`를 바꾸지 않는다**(앞쪽에 붙는다) — 보던 자리를 지킨다.
 * 입력 칸 뒤에 서서 그 아래까지 함께 내린다(붙어 있는 입력 칸이 마지막 쪽지를 덮지 않게).
 * 자리를 차지하지 않는다(`absolute`) — 흐름 끝에 반 칸짜리 틈이 남지 않게.
 */
export function ThreadScrollToEnd({ lastId }: { lastId: string | null }) {
    const anchor = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const scroller = anchor.current?.closest('main') ?? document.scrollingElement
        if (scroller) scroller.scrollTop = scroller.scrollHeight
    }, [lastId])
    return <div ref={anchor} aria-hidden className="absolute" />
}
