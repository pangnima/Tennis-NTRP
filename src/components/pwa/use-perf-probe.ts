'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { PERF_HIDDEN_AT_KEY, type PerfLoad, type PerfMove, type PerfReturn } from '@/lib/pwa/perf-probe'

/** 내용이 이만큼 조용하면 다 그려진 것으로 본다 · 이만큼 기다려도 안 멈추면 그만 센다 */
const QUIET_MS = 700
const GIVE_UP_MS = 20_000
const KEEP = 3

/** 숨은 시각 표시 — 저장소를 못 쓰는 브라우저에서는 조용히 넘어간다 */
function readHiddenAt(): number | null {
    try {
        const value = Number(sessionStorage.getItem(PERF_HIDDEN_AT_KEY))
        return value > 0 ? value : null
    } catch {
        return null
    }
}
function writeHiddenAt(value: number | null): void {
    try {
        if (value === null) sessionStorage.removeItem(PERF_HIDDEN_AT_KEY)
        else sessionStorage.setItem(PERF_HIDDEN_AT_KEY, String(value))
    } catch {
        // 저장소가 막혀 있으면 「꺼졌다 켜짐」 한 줄만 못 본다
    }
}

function readLoad(hydratedMs: number): PerfLoad {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]
    const hiddenAt = readHiddenAt()
    return {
        type: nav?.type ?? 'navigate',
        discarded: 'wasDiscarded' in document ? (document as Document & { wasDiscarded?: boolean }).wasDiscarded === true : null,
        // 새 문서를 받기 시작한 때(timeOrigin)와 견준다 — 같은 탭의 보통 이동은 0 이하가 나온다
        goneAfterHiddenMs: hiddenAt === null ? null : Math.max(0, performance.timeOrigin - hiddenAt),
        redirects: nav?.redirectCount ?? 0,
        ttfbMs: nav ? nav.responseStart : null,
        fcpMs: fcp ? fcp.startTime : null,
        hydratedMs,
        splash: document.documentElement.getAttribute('data-splash') === 'off' ? 'off' : 'shown',
    }
}

/** 이 문서가 어떻게 열렸나 — 첫 그림(FCP)이 아직이면 도착하는 대로 채운다 */
export function usePerfLoad(hydratedMs: number): PerfLoad {
    const [load, setLoad] = useState<PerfLoad>(() => readLoad(hydratedMs))
    useEffect(() => {
        writeHiddenAt(null) // 읽었으니 지운다 — 다음 새로고침이 「꺼졌다 켜짐」으로 읽히지 않게
        if (typeof PerformanceObserver === 'undefined') return
        const observer = new PerformanceObserver((list) => {
            const fcp = list.getEntriesByName('first-contentful-paint')[0]
            if (fcp) setLoad((prev) => ({ ...prev, fcpMs: fcp.startTime }))
        })
        try {
            observer.observe({ type: 'paint', buffered: true })
        } catch {
            // paint 항목을 주지 않는 브라우저 — 첫 그림 칸이 비어 있다
        }
        return () => observer.disconnect()
    }, [])
    return load
}

/** 앱 안의 이동 — 누른 때부터 새 주소의 틀이 설 때까지 · 본문(`#main-content`)이 조용해질 때까지 */
export function usePerfMoves(): PerfMove[] {
    const pathname = usePathname()
    const [moves, setMoves] = useState<PerfMove[]>([])
    const clickedAt = useRef<number | null>(null)
    const landed = useRef(pathname)

    useEffect(() => {
        const onClick = () => { clickedAt.current = performance.now() }
        document.addEventListener('click', onClick, true)
        return () => document.removeEventListener('click', onClick, true)
    }, [])

    useEffect(() => {
        if (landed.current === pathname) return
        landed.current = pathname
        const startedAt = clickedAt.current
        clickedAt.current = null
        if (startedAt === null) return
        const commitMs = performance.now() - startedAt
        let lastChange = performance.now()
        const main = document.getElementById('main-content')
        const observer = new MutationObserver(() => { lastChange = performance.now() })
        if (main) observer.observe(main, { childList: true, subtree: true, characterData: true })
        const timer = window.setInterval(() => {
            const now = performance.now()
            const gaveUp = now - startedAt > GIVE_UP_MS
            if (now - lastChange < QUIET_MS && !gaveUp) return
            window.clearInterval(timer)
            observer.disconnect()
            setMoves((prev) => [...prev, { path: pathname, commitMs, settledMs: gaveUp ? null : lastChange - startedAt }].slice(-KEEP))
        }, 200)
        return () => {
            window.clearInterval(timer)
            observer.disconnect()
        }
    }, [pathname])

    return moves
}

/** 살아 있는 화면으로 돌아온 순간 — 숨은 시간과, 보인 뒤 두 프레임이 그려지기까지 */
export function usePerfReturns(): PerfReturn[] {
    const [returns, setReturns] = useState<PerfReturn[]>([])
    useEffect(() => {
        let hiddenAt: number | null = null
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                hiddenAt = Date.now()
                writeHiddenAt(hiddenAt)
                return
            }
            writeHiddenAt(null)
            if (hiddenAt === null) return
            const hiddenMs = Math.max(0, Date.now() - hiddenAt)
            hiddenAt = null
            const shownAt = performance.now()
            requestAnimationFrame(() => requestAnimationFrame(() => {
                setReturns((prev) => [...prev, { hiddenMs, frameMs: performance.now() - shownAt }].slice(-KEEP))
            }))
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [])
    return returns
}
