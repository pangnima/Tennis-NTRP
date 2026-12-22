'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, type RefObject } from 'react'

import { FALLBACK_MS, navigationKey } from '@/components/common/navigation-key'

export { FALLBACK_MS }

/**
 * **멈춘 이동의 탈출구**(12-17 2차 — `navigation-feedback.tsx`에서 갈라 둔 조각).
 *
 * 막대·잠금은 앱이 산 채로 도는 장치다. 앱의 라우터가 응답을 잃으면 사용자는 영원히 「가는 중」인 화면을 만나고
 * 아무것도 누를 수 없다(간헐적 2~18초 먹통). 브라우저가 문서를 새로 받는 길은 앱과 무관하게 늘 동작하므로,
 * 일정 시간이 지나도 그 주소에 닿지 못하면 **잠금을 먼저 풀고 그 주소를 문서째 다시 연다**.
 *
 * 시계는 둘이어야 한다 — 하나로는 실제로 멈춤을 못 잡았다(12-17 프리뷰 실측).
 *   ① **pending이 올라온 뒤** — `Link`의 `useLinkStatus`·`useNavigate`가 알려 준 「가는 중」이 `FALLBACK_MS` 넘게 그대로.
 *   ② **이동을 시작한 순간부터** — 프리패치가 끝나 있는 링크는 pending이 올라오지 않는다(5~11초 이동에 막대도 잠금도 없었다).
 *
 * ⚠ ②는 **`Link`의 `onNavigate`가 건다**(12-17 밤 점검). 예전에는 창 단위 클릭 리스너가 모든 `<a>` 클릭에 시계를 걸어,
 * 링크가 스스로 이동을 막은 자리 — 비공개 매칭 줄(비밀번호 팝업) · 하단 탭 뿌리 다시 누름(맨 위로) — 에서도 몇 초 뒤
 * 문서째 새로 열어 버렸다. `onNavigate`는 Next가 **실제로 클라이언트 이동을 시작할 때만** 부른다(보조키·막힌 클릭·바깥 주소 제외).
 *
 * `replace`로 가는 이동(하단 탭)은 탈출구도 `location.replace` — 히스토리를 쌓지 않는다는 탭 규칙을 지킨다.
 */

/** 시계가 울렸을 때 문서째 그 주소로 — replace 이동이면 히스토리를 늘리지 않는다 */
function hardNavigate(key: string, replace: boolean): void {
    const url = new URL(key, window.location.origin).href
    if (replace) window.location.replace(url)
    else window.location.assign(url)
}

/** 지금 주소(경로 + 검색어) — 도착했는지 견주는 값 */
function currentKey(): string {
    return `${window.location.pathname}${window.location.search}`
}

type Watchdog = {
    /** `Link`의 `onNavigate`가 부른다 — 이동을 시작한 순간의 시계(②) */
    armNavigation: (href: string, replace: boolean) => void
}

/**
 * 두 시계를 설치한다. `releasePending`은 잠금을 내리는 함수(provider의 ref·state를 함께 비운다).
 * 도착(pathname이 바뀜)하거나 시계가 울리면 스스로 정리한다 — 정상 이동은 문서 이동을 타지 않는다.
 */
export function useNavigationWatchdog(pendingHref: string | null, pendingRef: RefObject<string | null>, releasePending: () => void): Watchdog {
    const pathname = usePathname()
    const navTimer = useRef<number | null>(null)
    /** 마지막으로 시작한 이동이 replace였나 — pending 시계(①)도 같은 방식으로 빠져나간다 */
    const lastMode = useRef<{ key: string; replace: boolean } | null>(null)

    const clearNavTimer = useCallback(() => {
        if (navTimer.current !== null) {
            window.clearTimeout(navTimer.current)
            navTimer.current = null
        }
    }, [])

    // ① pending이 올라온 뒤 — 같은 pending이 FALLBACK_MS 넘게 그대로면 멈춘 것으로 본다
    useEffect(() => {
        if (!pendingHref) return
        const stuck = pendingHref
        const timer = window.setTimeout(() => {
            if (pendingRef.current !== stuck) return
            releasePending()
            hardNavigate(stuck, lastMode.current?.key === stuck && lastMode.current.replace)
        }, FALLBACK_MS)
        return () => window.clearTimeout(timer)
    }, [pendingHref, pendingRef, releasePending])

    // 도착하면 이동 시계를 지운다
    useEffect(() => clearNavTimer(), [pathname, clearNavTimer])
    useEffect(() => clearNavTimer, [clearNavTimer])

    // ② 이동을 시작한 순간부터 — 프리패치가 끝나 pending이 안 올라오는 링크도 이쪽이 잡는다
    const armNavigation = useCallback((href: string, replace: boolean) => {
        const target = navigationKey(href, window.location.origin)
        if (target === null || target === currentKey()) return
        lastMode.current = { key: target, replace }
        clearNavTimer()
        navTimer.current = window.setTimeout(() => {
            navTimer.current = null
            if (currentKey() === target) return
            releasePending()
            hardNavigate(target, replace)
        }, FALLBACK_MS)
    }, [clearNavTimer, releasePending])

    return { armNavigation }
}
