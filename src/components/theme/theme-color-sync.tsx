'use client'

import { useEffect } from 'react'
import { useTheme } from 'next-themes'

/**
 * 브라우저 크롬 색(`theme-color`)을 **지금 테마의 `--background`**에 맞춘다.
 *
 * `viewport.themeColor`는 정적 값이라 다크 하나만 말할 수 있고, `prefers-color-scheme`로 가르면 OS 설정을 따른다 —
 * 이 앱의 테마는 OS가 아니라 사용자가 고르는 것이라(`ThemeProvider defaultTheme="dark"` + 사이드바 [라이트 모드])
 * 라이트 OS + 다크 앱에서 브라우저 상단 바만 밝게 떴다(12-14 QA). 테마가 바뀔 때마다 토큰을 다시 읽어 맞춘다.
 *
 * 값은 CSS 변수에서 읽는다 — hex를 화면 코드에 두지 않는다(`colors.test.ts`가 layout의 정적 값만 대조한다).
 */
export function ThemeColorSync() {
    const { resolvedTheme } = useTheme()

    useEffect(() => {
        const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
        if (!meta) return
        // `--background`는 `var(--palette-…)`를 거치지만 computed 값은 이미 hex로 풀려 있다
        const background = getComputedStyle(document.documentElement).getPropertyValue('--background').trim()
        if (background) meta.content = background
    }, [resolvedTheme])

    return null
}
