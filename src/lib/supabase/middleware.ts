// 핵심 목적: 매 요청마다 Supabase 세션 토큰을 자동 갱신한다 — `src/proxy.ts`(Next 16의 프록시 = 옛 미들웨어, Node 런타임)가 부른다.
// getClaims() 호출 자체가 토큰 갱신 트리거이므로 반드시 호출되어야 함(만료가 가까우면 갱신한 뒤 검증한다).
// 인증 가드(리다이렉트) 도 이 함수에서 함께 처리.
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/supabase'
import { HOME_PATH } from '@/lib/nav-items'
import { isProtectedPath } from '@/lib/auth/protected-paths'
import { isSafeNext } from '@/lib/auth/safe-next'
import { supabaseEnv } from '@/lib/supabase/env'
import { pinnedJwks } from '@/lib/supabase/jwks'

/**
 * 프록시가 Supabase에 보내는 요청의 표식 — `User-Agent: ntrp-proxy`(12-17 밤).
 * 프록시가 Node가 된 뒤(5단계) 프록시도 페이지 함수도 UA `node`라 Supabase 로그(`edge_logs`)에서 둘을 가를 수 없었다
 * (`X-Client-Info`는 `@supabase/ssr`가 덮어쓴다). 토큰 갱신·JWKS 조회 수를 재는 SQL이 이 값을 본다 — `docs/perf/navigation-latency.md` 3절.
 */
export const PROXY_USER_AGENT = 'ntrp-proxy'

const proxyFetch: typeof fetch = (input, init) => {
    const headers = new Headers(init?.headers)
    headers.set('User-Agent', PROXY_USER_AGENT)
    return fetch(input, { ...init, headers })
}

export async function updateSession(request: NextRequest) {
    // supabaseResponse를 초기화한 뒤 setAll 내부에서 재생성하는 이유:
    // @supabase/ssr이 갱신된 쿠키를 응답에 실을 수 있도록 NextResponse 인스턴스를 교체해야 함.
    let supabaseResponse = NextResponse.next({ request })

    const { url, anonKey } = supabaseEnv()
    const supabase = createServerClient<Database>(
        url,
        anonKey,
        {
            global: { fetch: proxyFetch },
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet, headers) {
                    cookiesToSet.forEach(({ name, value }) =>
                        request.cookies.set(name, value)
                    )
                    supabaseResponse = NextResponse.next({ request })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    )
                    // 갱신된 세션 쿠키를 실은 응답은 CDN이 캐시하면 안 된다(남의 토큰이 나갈 수 있다) — 라이브러리가 주는 no-store 헤더를 그대로 싣는다
                    Object.entries(headers).forEach(([key, value]) =>
                        supabaseResponse.headers.set(key, value)
                    )
                },
            },
        }
    )

    // getClaims() 호출이 세션 토큰 갱신 트리거 — 이 줄을 제거하면 세션이 만료됨. createServerClient와 이 줄 사이에 다른 코드를 두지 않는다(Supabase 안내).
    // getUser()가 아니라 getClaims()다(12-17): JWT 서명을 여기서 직접 검증해(비대칭 키 ES256 + 캐시된 JWKS) Auth 서버에 묻지 않는다.
    // getUser()일 때는 모든 요청(화면·프리패치·서버 액션)이 Auth 서버를 한 번씩 불렀고, prod 미들웨어는 싱가포르에서 돌아 p50 129ms · p90 353ms였다
    // (하루 855회 — docs/perf/navigation-latency.md). 끊긴 세션의 읽기 여유(토큰 만료까지)는 오너 결정 12-17 — lib/auth/viewer.ts.
    // 공개 키(JWKS)는 환경변수로 미리 쥔다(12-23, lib/supabase/jwks.ts) — 새로 뜬 프록시 인스턴스마다 나가던 조회(0.18~0.38초)가 없다.
    const { data } = await supabase.auth.getClaims(undefined, { jwks: pinnedJwks() })
    const user = data?.claims.sub ? { id: data.claims.sub } : null

    const path = request.nextUrl.pathname

    // 서버 액션(POST)은 리다이렉트하지 않는다(F-19). 세션이 남은 채 열려 있던 /login(뒤로 가기·다른 탭 로그인)에서
    // 제출하거나 보호 화면에서 세션이 만료된 뒤 제출하면, 307을 받은 액션 응답이 HTML이 되어
    // 「An unexpected response was received from the server」로 터진다. 이 앱이 받는 POST는 서버 액션뿐이고
    // 액션은 저마다 getUser() null 분기를 가지므로(데이터는 RLS가 지킨다 — 쓰기의 로그인 확인은 액션의 getUser()가 Auth 서버에 묻는다) 세션 갱신만 하고 통과시킨다.
    if (request.method === 'POST') return supabaseResponse

    // 보호 라우트: 비로그인 시 /login 리다이렉트. 목록은 `lib/auth/protected-paths.ts` 한 벌(robots.txt도 같은 표를 읽는다) —
    // /onboarding은 (main) 밖이어도 같은 가드, 초대 링크 착지(`/matches/join/<token>`)는 보호하지 않는다(0108 — 그 이유도 그 파일에).
    /**
     * 리다이렉트에도 **갱신된 세션 쿠키를 옮겨 싣는다**(12-24) — 위의 로그인 확인이 만료된 토큰을 갱신했으면 새 쿠키는 `supabaseResponse`에만 있다.
     * 새로 만든 응답으로 보내면 그 쿠키가 버려져, 브라우저가 옛 쿠키로 다음 화면을 요청하고 갱신(Auth 서버 왕복)을 한 번 더 한다.
     */
    const redirectWith = (url: URL) => {
        const response = NextResponse.redirect(url)
        supabaseResponse.cookies.getAll().forEach((c) => response.cookies.set(c))
        return response
    }

    const isMainRoute = isProtectedPath(path)
    if (isMainRoute && !user) {
        // 원래 가려던 경로(+쿼리)를 next로 넘겨 로그인 후 복귀시킨다 (예: 초대 링크).
        const intended = path + request.nextUrl.search
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        url.search = ''
        url.searchParams.set('next', intended)
        return redirectWith(url)
    }

    // 관리자 화면(F-72-5): (main)의 loading.tsx가 스트리밍을 먼저 시작해서, 페이지의 notFound()는 404 화면을 그려도 HTTP 상태는 200이다.
    // 관리자가 아니면 스트리밍 전인 여기서 막는다 — 없는 경로로 rewrite하면 루트 not-found가 진짜 404로 그려진다(Next 16 loading.md 「Status codes」).
    // 쿼리는 /admin에서만 돈다. 페이지의 notFound()는 그대로 둔다(이중 안전장치 — 데이터는 RPC의 is_admin()이 지킨다).
    if (path.startsWith('/admin') && user) {
        const { data: me } = await supabase.from('users').select('role').eq('id', user.id).maybeSingle()
        if (me?.role !== 'admin') {
            const notFound = NextResponse.rewrite(new URL('/404', request.url), { status: 404 })
            supabaseResponse.cookies.getAll().forEach((c) => notFound.cookies.set(c))
            return notFound
        }
    }

    // 인증 라우트: 이미 로그인된 사용자는 next(있으면) 또는 홈으로 리다이렉트.
    // 찾기 두 화면도 로그인 이전의 화면이다(U-4) — 헤더가 없어 로그인한 사람에게는 돌아갈 길이 로고뿐이었다
    const isAuthRoute = path === '/login' || path === '/signup' || path === '/find-id' || path === '/forgot-password'
    if (isAuthRoute && user) {
        const next = request.nextUrl.searchParams.get('next')
        const dest = isSafeNext(next) ? next : HOME_PATH
        return redirectWith(new URL(dest, request.url))
    }

    // 랜딩(/): 로그인 상태면 서비스 소개가 아니라 홈으로 보낸다.
    // 착지 경로는 로그인 직후와 같아야 하므로 HOME_PATH 하나만 본다.
    if (path === '/' && user) {
        return redirectWith(new URL(HOME_PATH, request.url))
    }

    return supabaseResponse
}
