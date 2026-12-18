'use client'

import { useEffect, useState } from 'react'

import { standaloneNow, touchNow } from '@/lib/pwa/display'
import {
    hiddenDurationMs,
    initialSplashWaitMs,
    RETURN_SPLASH_HOLD_MS,
    SPLASH_FADE_MS,
    shouldShowReturnSplash,
} from '@/lib/pwa/splash'

type SplashMode = 'initial' | 'returning' | 'gone'

/** 페이드아웃 트랜지션(`SPLASH_FADE_MS`)이 끝난 뒤 DOM에서 치우기까지의 여유 */
const REMOVE_AFTER_FADE_MS = SPLASH_FADE_MS + 40
/** `visibilitychange`·`pageshow`가 잇달아 와도 전환을 한 번만 재생한다 */
const RETURN_COOLDOWN_MS = 3_000

/**
 * 브랜드 스플래시 — 루트 레이아웃 HTML에 들어가 **하이드레이션 전부터** CSS만으로 그려지고,
 * 마운트가 끝나면 페이드아웃해 DOM에서 사라진다. `(main)` 안의 페이지 이동에서는 루트 레이아웃이 유지되므로
 * 다시 뜨지 않는다(첫 문서 로드에 한 번).
 *
 * 홈 화면 앱(standalone)·모바일이 20초 넘게 백그라운드에 있다가 돌아오면 짧게 다시 보여
 * OS가 탭을 깨우는 찰나의 까만 공백을 덮는다. 모양·색은 `globals.css`의 `.ntrp-splash`가 정한다.
 * 서버 그림과 첫 클라이언트 그림이 같아(상태 초기값 `initial`) 하이드레이션 불일치가 없다.
 */
export function AppSplash() {
    const [mode, setMode] = useState<SplashMode>('initial')
    const [leaving, setLeaving] = useState(false)

    // 첫 진입 — SSR HTML이 이미 보인 시간을 빼고 최소 노출 시간을 채운 뒤 페이드아웃한다
    useEffect(() => {
        const wait = initialSplashWaitMs(performance.now())
        const startFade = window.setTimeout(() => setLeaving(true), wait)
        const remove = window.setTimeout(() => setMode('gone'), wait + REMOVE_AFTER_FADE_MS)
        return () => {
            window.clearTimeout(startFade)
            window.clearTimeout(remove)
        }
    }, [])

    // 백그라운드 복귀 — 숨긴 시각을 기록하고, 돌아왔을 때 기준을 넘겼으면 짧게 보여 준다
    useEffect(() => {
        const timers: number[] = []
        let hiddenAt: number | null = null
        let lastReturnAt = 0

        const showReturn = () => {
            const now = Date.now()
            if (now - lastReturnAt < RETURN_COOLDOWN_MS) return
            lastReturnAt = now
            timers.splice(0).forEach((id) => window.clearTimeout(id))
            setMode('returning')
            setLeaving(false)
            timers.push(window.setTimeout(() => setLeaving(true), RETURN_SPLASH_HOLD_MS))
            timers.push(
                window.setTimeout(() => {
                    setMode('gone')
                    setLeaving(false)
                }, RETURN_SPLASH_HOLD_MS + REMOVE_AFTER_FADE_MS),
            )
        }
        const resume = () => {
            const elapsed = hiddenAt === null ? 0 : hiddenDurationMs(hiddenAt, Date.now())
            hiddenAt = null
            if (shouldShowReturnSplash(elapsed, { standalone: standaloneNow(), touch: touchNow() })) showReturn()
        }
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                if (hiddenAt === null) hiddenAt = Date.now()
            } else if (document.visibilityState === 'visible') {
                resume()
            }
        }
        const onPageHide = () => {
            if (hiddenAt === null) hiddenAt = Date.now()
        }
        const onPageShow = (event: PageTransitionEvent) => {
            if (event.persisted) resume()
        }

        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('pagehide', onPageHide)
        window.addEventListener('pageshow', onPageShow)
        return () => {
            timers.forEach((id) => window.clearTimeout(id))
            document.removeEventListener('visibilitychange', onVisibility)
            window.removeEventListener('pagehide', onPageHide)
            window.removeEventListener('pageshow', onPageShow)
        }
    }, [])

    if (mode === 'gone') return null

    return (
        <div className="ntrp-splash" data-mode={mode} data-leaving={leaving ? 'true' : 'false'} aria-hidden="true">
            <div className="ntrp-splash-inner">
                <div className="ntrp-splash-icon" />
                <p className="ntrp-splash-word">
                    NTRP<span className="ntrp-splash-word-accent">.me</span>
                </p>
                <div className="ntrp-splash-bar">
                    <span className="ntrp-splash-bar-fill" />
                </div>
            </div>
        </div>
    )
}
