'use client'

import { useEffect } from 'react'

import { markConversationReadAction } from '@/lib/actions/messages'

/**
 * 대화를 열면 읽음으로 — 화면에는 아무것도 그리지 않는다. **안 읽은 쪽지가 있을 때만** 페이지가 올린다(12-17 3단계 —
 * 읽을 것이 없는데도 액션과 다시 그리기가 돌아 대화를 열 때마다 화면이 3번 그려졌다).
 * `latest` = 마지막으로 받은 쪽지의 시각 — 새 쪽지가 와서 다시 그려지면 한 번 더 돈다.
 * 다시 그리기는 액션의 `refresh()` 하나가 한다(헤더의 편지 점·종까지 함께 꺼진다).
 */
export function ThreadReadMarker({ peerId, latest }: { peerId: string; latest: string }) {
    useEffect(() => {
        void markConversationReadAction(peerId)
    }, [peerId, latest])
    return null
}
