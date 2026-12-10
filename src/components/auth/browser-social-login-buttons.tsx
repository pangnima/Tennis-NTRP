'use client'

import { useSyncExternalStore } from 'react'

import { SocialLoginButtons } from '@/components/auth/social-login-buttons'
import { detectInAppBrowser } from '@/lib/auth/in-app-browser'

// 브라우저 사정은 바뀌지 않는다 — 구독할 것이 없다. 스냅샷은 원시값만(객체를 돌려주면 매번 새 값이라 렌더가 끝나지 않는다)
const subscribe = () => () => {}
const readInApp = () => detectInAppBrowser(navigator.userAgent)
const readUrl = () => window.location.href
const onServer = () => null

type Props = { next?: string; only?: string }

/**
 * 소셜 버튼 — 앱 안 브라우저(카카오톡 등)를 **브라우저에서** 알아보는 판(12-10). `/login`은 서버가 요청 헤더로 판정해
 * `SocialLoginButtons`에 넘기지만, 헤더를 읽을 수 없는 자리가 있다: 정적 페이지(랜딩 — 읽으면 요청마다 그린다)와
 * 클라이언트 컴포넌트 안(아이디 찾기 결과). 서버가 그린 첫 화면에는 버튼이 있고, 앱 안 브라우저면 하이드레이션 직후 안내로 바뀐다.
 */
export function BrowserSocialLoginButtons({ next, only }: Props) {
    const inApp = useSyncExternalStore(subscribe, readInApp, onServer)
    const currentUrl = useSyncExternalStore(subscribe, readUrl, onServer)
    return <SocialLoginButtons next={next} only={only} inApp={inApp} currentUrl={currentUrl ?? undefined} />
}
