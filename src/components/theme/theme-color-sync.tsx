'use client'

import { useEffect } from 'react'

/**
 * 브라우저 크롬 색(`theme-color`)을 **지금 테마의 `--background`**에 맞춘다.
 *
 * `viewport.themeColor`는 정적 값이라 다크 하나만 말할 수 있고, `prefers-color-scheme`로 가르면 OS 설정을 따른다 —
 * 이 앱의 테마는 OS가 아니라 사용자가 고르는 것이라(`ThemeProvider defaultTheme="dark"` + 사이드바 [라이트 모드])
 * 라이트 OS + 다크 앱에서 브라우저 상단 바만 밝게 떴다(12-14 QA).
 *
 * 테마를 아는 방법이 **`<html class>`의 변화를 지켜보는 것**인 이유: `useTheme().resolvedTheme`는 React 상태라
 * 그 값이 바뀐 effect가 next-themes가 클래스를 바꾸기 **전에** 돌 수 있어, 한 박자 늦은(이전 테마의) 색을 읽는다.
 * 클래스가 실제로 바뀐 뒤 읽으면 토큰이 이미 새 모드로 풀려 있다. 값은 CSS 변수에서 읽는다 — 화면 코드에 hex를 두지 않는다.
 */
export function ThemeColorSync() {
    useEffect(() => {
        const apply = () => {
            const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
            if (!meta) return
            // `--background`는 `var(--palette-…)`를 거치지만 computed 값은 이미 hex로 풀려 있다
            const background = getComputedStyle(document.documentElement).getPropertyValue('--background').trim()
            if (background) meta.content = background
        }
        apply()
        const observer = new MutationObserver(apply)
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
        return () => observer.disconnect()
    }, [])

    return null
}
