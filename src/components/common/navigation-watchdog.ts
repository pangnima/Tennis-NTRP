'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, type RefObject } from 'react'

/**
 * **멈춘 이동의 탈출구**(12-17 2차 — `navigation-feedback.tsx`에서 갈라 둔 조각).
 *
 * 막대·잠금은 앱이 산 채로 도는 장치다. 앱의 라우터가 응답을 잃으면 사용자는 영원히 「가는 중」인 화면을 만나고
 * 아무것도 누를 수 없다(간헐적 2~18초 먹통). 브라우저가 문서를 새로 받는 길은 앱과 무관하게 늘 동작하므로,
 * 일정 시간이 지나도 그 주소에 닿지 못하면 **잠금을 먼저 풀고 그 주소를 문서째 다시 연다**(`location.assign`).
 *
 * 시계는 둘이어야 한다 — 하나로는 실제로 멈춤을 못 잡았다(12-17 프리뷰 실측).
 *   ① **pending이 올라온 뒤** — `Link`의 `useLinkStatus`·`useNavigate`가 알려 준 「가는 중」이 `FALLBACK_MS` 넘게 그대로.
 *   ② **누른 순간부터** — 프리패치가 끝나 있는 링크는 pending이 올라오지 않는다. 그 상태로 이동이 5~11초 걸린 것이
 *      실측에 있었고, 그때는 막대도 잠금도 켜지지 않아 ①번 시계가 아예 걸리지 않았다. 그래서 클릭에도 시계를 건다.
 */

/** 이만큼(5초) 가는 중이 그대로면 라우터가 응답을 잃은 것으로 보고 전체 문서 이동으로 넘긴다 */
export const FALLBACK_MS = 5000

/** 같은 출처의 주소를 「경로 + 검색어」 한 모양으로 — 링크의 href(상대·절대)와 누른 `<a>`의 href를 견준다 */
export function samePageKey(href: string): string {
    const url = new URL(href, window.location.origin)
    return url.origin === window.location.origin ? `${url.pathname}${url.search}` : url.href
}

/** 지금 주소(경로 + 검색어) — 도착했는지 견주는 값. 시계가 걸린 뒤 브라우저가 직접 본다 */
function currentKey(): string {
    return `${window.location.pathname}${window.location.search}`
}

/**
 * 두 시계를 설치한다. `releasePending`은 잠금을 내리는 함수(provider의 ref·state를 함께 비운다).
 * 도착(pathname이 바뀜)하거나 시계가 울리면 스스로 정리한다 — 정상 이동은 `location.assign`을 타지 않는다.
 */
export function useNavigationWatchdog(pendingHref: string | null, pendingRef: RefObject<string | null>, releasePending: () => void): void {
    const pathname = usePathname()
    const clickTimer = useRef<number | null>(null)

    const clearClickTimer = useCallback(() => {
        if (clickTimer.current !== null) {
            window.clearTimeout(clickTimer.current)
            clickTimer.current = null
        }
    }, [])

    // ① pending이 올라온 뒤 — 같은 pending이 FALLBACK_MS 넘게 그대로면 멈춘 것으로 본다
    useEffect(() => {
        if (!pendingHref) return
        const stuck = pendingHref
        const timer = window.setTimeout(() => {
            if (pendingRef.current !== stuck) return
            releasePending()
            window.location.assign(new URL(stuck, window.location.origin).href)
        }, FALLBACK_MS)
        return () => window.clearTimeout(timer)
    }, [pendingHref, pendingRef, releasePending])

    // 도착하면 누른 순간의 시계를 지운다
    useEffect(() => clearClickTimer(), [pathname, clearClickTimer])

    // ② 누른 순간부터 — 프리패치가 끝나 pending이 안 올라오는 링크도 이쪽이 잡는다
    useEffect(() => {
        const onClick = (event: MouseEvent) => {
            const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
            if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== '_self')) return
            if (anchor.hasAttribute('download')) return
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            const url = new URL(anchor.href, window.location.origin)
            if (url.origin !== window.location.origin) return
            // 가려는 곳이 지금 주소와 같으면 이동이 아니다(탭 뿌리 다시 누름 · `#절`) — 시계를 걸지 않는다
            const target = `${url.pathname}${url.search}`
            if (target === currentKey()) return

            clearClickTimer()
            clickTimer.current = window.setTimeout(() => {
                clickTimer.current = null
                if (currentKey() === target) return
                releasePending()
                window.location.assign(new URL(target, window.location.origin).href)
            }, FALLBACK_MS)
        }
        window.addEventListener('click', onClick, true)
        return () => window.removeEventListener('click', onClick, true)
    }, [clearClickTimer, releasePending])
}
