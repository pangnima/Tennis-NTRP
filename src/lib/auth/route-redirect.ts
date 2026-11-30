import { type NextRequest, NextResponse } from 'next/server'

/**
 * 라우트 핸들러의 리다이렉트 — `/auth/callback`·`/auth/confirm` 공용.
 * 로드밸런서(Vercel 등) 뒤에서는 `nextUrl.origin`이 내부 주소가 된다 — 원래 호스트를 복원한다.
 * 개발에서는 x-forwarded-host가 없거나 localhost라 그대로 origin을 쓴다.
 */
export function redirectTo(request: NextRequest, path: string): NextResponse {
    const forwardedHost = request.headers.get('x-forwarded-host')
    if (process.env.NODE_ENV !== 'development' && forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${path}`)
    }
    return NextResponse.redirect(new URL(path, request.nextUrl.origin))
}
