'use client'

import { useSyncExternalStore } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/** 닫은 기기 — 그 기기에서는 다시 보이지 않는다(메뉴 개편 12-25의 1회 안내) */
const DISMISSED_KEY = 'home-menu-notice-2026-12'

// 기기에서만 아는 값 — 서버 그림과 첫 그림은 null이라 배너가 없다(`HomePushCard`의 닫기와 같은 방식)
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
}
const readDismissed = () => localStorage.getItem(DISMISSED_KEY) !== null
const onServer = () => null

/**
 * **메뉴가 바뀌었다는 1회 안내**(12-25) — 메뉴가 12칸에서 다섯 칸으로 줄면서 클럽 · 친구 · 커뮤니티는 「모임」으로,
 * 대진표 · 쪽지 · 설정은 헤더의 프로필(내 허브)로 갔다. 홈 인사 아래에 한 번 서고, [닫기]를 누르면 그 기기에서 다시 보이지 않는다.
 * 개편이 익숙해지면 이 파일과 홈의 한 줄을 지운다.
 */
export function HomeMenuNotice() {
    const dismissed = useSyncExternalStore(subscribe, readDismissed, onServer)
    if (dismissed !== false) return null

    function dismiss() {
        localStorage.setItem(DISMISSED_KEY, '1')
        for (const listener of listeners) listener()
    }

    return (
        <section aria-label="메뉴 개편 안내" className={cn(CARD_BASE, 'flex items-center gap-3 border-primary/40 px-4 py-3')}>
            <p className={cn(TYPO.body2, 'min-w-0 flex-1 break-keep')}>
                <strong className="font-semibold">메뉴가 더 간단해졌어요</strong> — 클럽 · 친구는 &lsquo;모임&rsquo;, 대진표 · 쪽지 · 설정은 프로필에서!
            </p>
            <ActionButton size="sm" variant="ghost" onClick={dismiss}>닫기</ActionButton>
        </section>
    )
}
