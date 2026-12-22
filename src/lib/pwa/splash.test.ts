import { describe, expect, it } from 'vitest'

import { readRepo } from '@/lib/design/testing/repo-files'

import { SPLASH_FADE_MS, SPLASH_HOLD_MS, SPLASH_ONCE_SCRIPT, SPLASH_SEEN_KEY, SPLASH_TOTAL_MS } from './splash'

/** 한 줄 스크립트를 가짜 저장소·문서로 돌려 본다 — 브라우저에서는 전역 `sessionStorage`·`document`를 읽는다 */
function runOnce(storage: { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void }) {
    const attrs: Record<string, string> = {}
    const doc = { documentElement: { setAttribute: (name: string, value: string) => { attrs[name] = value } } }
    new Function('sessionStorage', 'document', SPLASH_ONCE_SCRIPT)(storage, doc)
    return attrs
}

function memoryStorage() {
    const data = new Map<string, string>()
    return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) } }
}

describe('브랜드 스플래시 — 앱을 새로 열 때 한 번', () => {
    it('이 탭의 첫 문서: 표시를 남기고 스플래시를 그대로 둔다', () => {
        const storage = memoryStorage()
        expect(runOnce(storage)).toEqual({})
        expect(storage.data.get(SPLASH_SEEN_KEY)).toBe('1')
    })

    it('같은 탭의 다음 문서(새로고침 · 문서째 다시 열기): <html data-splash="off">로 그리지 않는다', () => {
        const storage = memoryStorage()
        runOnce(storage)
        expect(runOnce(storage)).toEqual({ 'data-splash': 'off' })
    })

    it('저장소를 못 쓰는 브라우저에서도 죽지 않는다 — 스플래시가 보이고 CSS가 걷는다', () => {
        const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } }
        expect(runOnce(broken)).toEqual({})
    })
})

describe('브랜드 스플래시 — 스크립트 없이 걷힌다(globals.css가 거울)', () => {
    const css = readRepo('src/app/globals.css')
    const splash = css.match(/\n\.ntrp-splash \{[^}]*\}/)?.[0] ?? ''

    it('걷는 것은 CSS 애니메이션이다 — 보이는 시간 · 흐려지는 시간이 규칙의 값과 같고, 끝난 자리에 머문다(forwards)', () => {
        expect(splash).toContain(`animation: ntrp-splash-out ${SPLASH_FADE_MS}ms ease ${SPLASH_HOLD_MS}ms forwards;`)
        expect(SPLASH_TOTAL_MS).toBe(SPLASH_HOLD_MS + SPLASH_FADE_MS)
    })

    it('걷히면 visibility: hidden — 투명한 판이 화면의 누름을 가로막지 않는다', () => {
        const keyframes = css.match(/@keyframes ntrp-splash-out \{[\s\S]*?\n\}/)?.[0] ?? ''
        expect(keyframes).toMatch(/to \{[^}]*opacity: 0;[^}]*visibility: hidden;/)
        // 판을 손으로 통과시키는 옛 장치(pointer-events · data-leaving)에 기대지 않는다
        expect(splash).not.toContain('pointer-events')
        expect(css).not.toContain('data-leaving')
    })

    it('이미 보였으면 그리지 않는다 — 스크립트가 단 표시를 CSS가 읽는다', () => {
        expect(css).toMatch(/html\[data-splash="off"\] \.ntrp-splash \{\s*display: none;/)
    })

    it('오래 가리지 않는다 — 1초 안에 걷힌다', () => {
        expect(SPLASH_TOTAL_MS).toBeLessThanOrEqual(1_000)
    })

    it('클라이언트 컴포넌트가 아니다 — 하이드레이션을 기다리지 않는다', () => {
        const source = readRepo('src/components/pwa/app-splash.tsx')
        expect(source).not.toMatch(/^'use client'/m)
        expect(source).not.toMatch(/useEffect|useState/)
    })
})
