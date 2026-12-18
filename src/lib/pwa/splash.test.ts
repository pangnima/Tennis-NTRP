import { describe, expect, it } from 'vitest'

import {
    hiddenDurationMs,
    INITIAL_SPLASH_MIN_MS,
    initialSplashWaitMs,
    RETURN_SPLASH_HIDDEN_MS,
    shouldShowReturnSplash,
} from './splash'

describe('PWA 브랜드 스플래시 규칙', () => {
    it('백그라운드 복귀 스플래시는 standalone 이거나 손가락 기기일 때만 보여 준다', () => {
        const long = RETURN_SPLASH_HIDDEN_MS
        expect(shouldShowReturnSplash(long, { standalone: true, touch: false })).toBe(true)
        expect(shouldShowReturnSplash(long, { standalone: false, touch: true })).toBe(true)
        expect(shouldShowReturnSplash(long, { standalone: false, touch: false })).toBe(false)
    })

    it('잠깐 숨었다 돌아온 경우(20초 미만)에는 보여 주지 않는다', () => {
        const env = { standalone: true, touch: true }
        expect(shouldShowReturnSplash(RETURN_SPLASH_HIDDEN_MS - 1, env)).toBe(false)
        expect(shouldShowReturnSplash(0, env)).toBe(false)
    })

    it('임계값은 15~30초 사이에 둔다', () => {
        expect(RETURN_SPLASH_HIDDEN_MS).toBeGreaterThanOrEqual(15_000)
        expect(RETURN_SPLASH_HIDDEN_MS).toBeLessThanOrEqual(30_000)
    })

    it('첫 진입 스플래시는 최소 노출 시간만 채우고, 이미 오래 보였다면 바로 페이드한다', () => {
        expect(initialSplashWaitMs(0)).toBe(INITIAL_SPLASH_MIN_MS)
        expect(initialSplashWaitMs(100)).toBe(INITIAL_SPLASH_MIN_MS - 100)
        expect(initialSplashWaitMs(INITIAL_SPLASH_MIN_MS)).toBe(0)
        expect(initialSplashWaitMs(5_000)).toBe(0)
        expect(initialSplashWaitMs(-50)).toBe(INITIAL_SPLASH_MIN_MS)
    })

    it('숨긴 시간은 시계가 뒤로 가도 음수가 되지 않는다', () => {
        expect(hiddenDurationMs(1_000, 21_000)).toBe(20_000)
        expect(hiddenDurationMs(1_000, 500)).toBe(0)
    })
})
