import 'server-only'

import { headers } from 'next/headers'

import { detectInAppBrowser, type InAppBrowser } from '@/lib/auth/in-app-browser'

/**
 * 이 요청의 브라우저 사정 — 소셜 버튼이 앱 안 브라우저를 알아보도록 페이지(서버)가 읽어 내린다
 * (`LoginForm`은 클라이언트 컴포넌트라 버튼이 직접 헤더를 읽을 수 없다).
 * `path` = 지금 화면의 경로 + 쿼리. 카카오톡의 [다른 브라우저로 열기]가 같은 주소를 바깥 브라우저에서 연다.
 */
export async function readRequestBrowser(path: string): Promise<{ inApp: InAppBrowser | null; currentUrl: string }> {
    const h = await headers()
    const origin = process.env.NEXT_PUBLIC_SITE_URL || `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`
    return { inApp: detectInAppBrowser(h.get('user-agent')), currentUrl: `${origin}${path}` }
}
