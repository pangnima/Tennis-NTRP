// 핵심 목적: 매 요청마다 Supabase 세션 토큰을 자동 갱신한다.
// getUser() 호출 자체가 토큰 갱신 트리거이므로 반드시 호출되어야 함.
// 인증 가드(리다이렉트) 도 이 함수에서 함께 처리.
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/supabase'
import { HOME_PATH } from '@/lib/nav-items'
import { isSafeNext } from '@/lib/auth/safe-next'
import { supabaseEnv } from '@/lib/supabase/env'

export async function updateSession(request: NextRequest) {
    // supabaseResponse를 초기화한 뒤 setAll 내부에서 재생성하는 이유:
    // @supabase/ssr이 갱신된 쿠키를 응답에 실을 수 있도록 NextResponse 인스턴스를 교체해야 함.
    let supabaseResponse = NextResponse.next({ request })

    const { url, anonKey } = supabaseEnv()
    const supabase = createServerClient<Database>(
        url,
        anonKey,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) =>
                        request.cookies.set(name, value)
                    )
                    supabaseResponse = NextResponse.next({ request })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    // getUser() 호출이 세션 토큰 갱신 트리거 — 이 줄을 제거하면 세션이 만료됨
    const {
        data: { user },
    } = await supabase.auth.getUser()

    const path = request.nextUrl.pathname

    // 서버 액션(POST)은 리다이렉트하지 않는다(F-19). 세션이 남은 채 열려 있던 /login(뒤로 가기·다른 탭 로그인)에서
    // 제출하거나 보호 화면에서 세션이 만료된 뒤 제출하면, 307을 받은 액션 응답이 HTML이 되어
    // 「An unexpected response was received from the server」로 터진다. 이 앱이 받는 POST는 서버 액션뿐이고
    // 액션은 저마다 getUser() null 분기를 가지므로(데이터는 RLS가 지킨다) 세션 갱신만 하고 통과시킨다.
    if (request.method === 'POST') return supabaseResponse

    // 보호 라우트: 비로그인 시 /login 리다이렉트.
    // /onboarding은 (main) 밖이지만 로그인한 사람만 쓰는 화면이라 같은 가드를 받는다
    // (그 레이아웃 안에 두면 게이트가 스스로를 리다이렉트해 루프가 된다 — lib/profile/onboarding-gate.ts)
    // 초대 링크 착지(`/matches/join/<token>`)는 보호하지 않는다(0108) — 비로그인 방문자를 그 핸들러가 초대 화면(`/invite/<token>`)으로
    // 보낸다. 여기서 로그인으로 튕기면 회원이 아닌 사람은 무슨 링크인지도 모른 채 로그인 화면만 본다.
    const isInviteLanding = path.startsWith('/matches/join/')
    const isMainRoute =
        path.startsWith('/profile') ||
        path.startsWith('/me') ||
        path.startsWith('/home') ||
        (path.startsWith('/matches') && !isInviteLanding) ||
        path.startsWith('/games') ||
        path.startsWith('/record') ||
        path.startsWith('/ranking') ||
        path.startsWith('/community') ||
        path.startsWith('/messages') ||
        path.startsWith('/admin') ||
        path.startsWith('/onboarding')
    if (isMainRoute && !user) {
        // 원래 가려던 경로(+쿼리)를 next로 넘겨 로그인 후 복귀시킨다 (예: 초대 링크).
        const intended = path + request.nextUrl.search
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        url.search = ''
        url.searchParams.set('next', intended)
        return NextResponse.redirect(url)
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
        return NextResponse.redirect(new URL(dest, request.url))
    }

    // 랜딩(/): 로그인 상태면 서비스 소개가 아니라 홈으로 보낸다.
    // 착지 경로는 로그인 직후와 같아야 하므로 HOME_PATH 하나만 본다.
    if (path === '/' && user) {
        return NextResponse.redirect(new URL(HOME_PATH, request.url))
    }

    return supabaseResponse
}
