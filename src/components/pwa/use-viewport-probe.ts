'use client'

import { useEffect, useState } from 'react'

import type { PerfLine } from '@/lib/pwa/perf-probe'

/** CSS 길이 하나를 px로 잰다 — 잴 때만 문서에 붙였다 뗀다 */
function measure(style: Partial<CSSStyleDeclaration>, read: (el: HTMLElement) => number): number {
    const el = document.createElement('div')
    Object.assign(el.style, { position: 'fixed', top: '0', left: '0', width: '0', visibility: 'hidden', pointerEvents: 'none' }, style)
    document.body.appendChild(el)
    const value = read(el)
    el.remove()
    return Math.round(value)
}

/**
 * 화면 높이 진단(12-23 — 안드로이드에서 당겨 새로고침한 뒤 하단 탭이 시스템 내비게이션 바 아래로 내려간 신고).
 * 셸은 그때 `h-dvh` 세로 틀이었고 탭은 그 마지막 칸이라, 탭이 가려졌다면 **브라우저가 말하는 높이가 보이는 높이보다 큰 것**이다
 * (스크린샷으로 dvh가 56px 컸음을 확인해 틀을 `fixed inset-0`으로 바꿨다 — 이 줄들은 고친 뒤의 확인용이다).
 * 어느 값이 어긋났는지(창 · dvh · 안전 영역 · 셸 · 탭 바닥)를 한 번에 읽는다.
 */
function readViewport(): PerfLine[] {
    const dvh = measure({ height: '100dvh' }, (el) => el.offsetHeight)
    const svh = measure({ height: '100svh' }, (el) => el.offsetHeight)
    const lvh = measure({ height: '100lvh' }, (el) => el.offsetHeight)
    const fixed = measure({ bottom: '0', height: 'auto' }, (el) => el.getBoundingClientRect().bottom)
    const safeBottom = measure({ paddingBottom: 'env(safe-area-inset-bottom)' }, (el) => el.offsetHeight)
    const safeTop = measure({ paddingBottom: 'env(safe-area-inset-top)' }, (el) => el.offsetHeight)
    // 같은 이름의 메뉴가 둘이다(사이드바 · 하단 탭) — 보이는 쪽만 잰다
    const tab = [...document.querySelectorAll('nav[aria-label="주 메뉴"]')].map((el) => el.getBoundingClientRect()).find((rect) => rect.height > 0 && rect.width > rect.height)
    const standalone = window.matchMedia('(display-mode: standalone)').matches
    return [
        { label: '창 높이', value: `inner ${window.innerHeight} · visual ${Math.round(window.visualViewport?.height ?? 0)} · client ${document.documentElement.clientHeight}` },
        { label: '기기', value: `screen ${screen.height} · avail ${screen.availHeight} · ×${window.devicePixelRatio}` },
        { label: 'vh', value: `d ${dvh} · s ${svh} · l ${lvh} · fixed ${fixed}` },
        { label: '안전 영역', value: `위 ${safeTop} · 아래 ${safeBottom}` },
        { label: '하단 탭', value: tab ? `${Math.round(tab.top)}~${Math.round(tab.bottom)}` : '없음' },
        { label: '문서', value: `스크롤 ${Math.round(window.scrollY)} · 높이 ${document.documentElement.scrollHeight} · ${standalone ? '앱' : '브라우저'}` },
    ]
}

/** 화면 높이 값들 — 창 크기가 바뀌면 다시 잰다 */
export function useViewportLines(): PerfLine[] {
    const [lines, setLines] = useState<PerfLine[]>([])
    useEffect(() => {
        const update = () => setLines(readViewport())
        update()
        // 셸(하단 탭)은 이 판보다 늦게 설 수 있다 — 한 번 더 잰다
        const later = window.setTimeout(update, 1_500)
        window.addEventListener('resize', update)
        window.visualViewport?.addEventListener('resize', update)
        return () => {
            window.clearTimeout(later)
            window.removeEventListener('resize', update)
            window.visualViewport?.removeEventListener('resize', update)
        }
    }, [])
    return lines
}
