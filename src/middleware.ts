import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
    return await updateSession(request)
}

export const config = {
    // _next/static, _next/image, favicon, 이미지 파일은 제외하고 나머지 모든 경로에 미들웨어 적용.
    // 모든 페이지 요청마다 Supabase getUser()가 호출되므로 인증이 필요 없는 정적 경로는 반드시 제외.
    // PWA의 서비스 워커(`/sw.js` — 브라우저가 새로 열 때마다 바뀌었는지 확인한다)와 매니페스트도 로그인과 상관없다.
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|sw\\.js$|manifest\\.webmanifest$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
