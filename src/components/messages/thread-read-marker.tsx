'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

import { markConversationReadAction } from '@/lib/actions/messages'

/**
 * 대화를 열면 읽음으로 — 화면에는 아무것도 그리지 않는다. 안 읽은 쪽지가 있을 때만 페이지가 올린다
 * (`latest` = 마지막으로 받은 쪽지의 시각 — 새 쪽지가 와서 다시 그려지면 한 번 더 돈다). 끝나면 헤더의 점이 꺼지게 새로 그린다.
 */
export function ThreadReadMarker({ peerId, latest }: { peerId: string; latest: string }) {
    const router = useRouter()
    useEffect(() => {
        let alive = true
        void markConversationReadAction(peerId).then((result) => { if (alive && !result.error) router.refresh() })
        return () => { alive = false }
    }, [peerId, latest, router])
    return null
}
