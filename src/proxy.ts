import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

/**
 * 요청 앞단 — 세션 갱신 + 보호 라우트 리다이렉트(`lib/supabase/middleware.ts`).
 *
 * Next 16에서 `middleware.ts`가 `proxy.ts`로 바뀌었다(파일 이름·내보내는 함수 이름). **런타임도 Edge가 아니라 Node.js다**
 * — `runtime`을 따로 적을 수 없고, 적으면 빌드가 거부한다(node_modules/next/dist/docs `proxy.md` 「Runtime」).
 *
 * 왜 옮겼나(12-17, 5단계 인프라 — `docs/perf/navigation-latency.md` 4.3): Edge 미들웨어는 Hobby 플랜에서 함수 리전
 * 설정(`vercel.json` `regions: ["icn1"]`)을 따르지 않고 Vercel이 고른 곳에서 돌았다 — prod 로그의 출발지가
 * **싱가포르(Amazon Singapore)** 였고, 매 요청 Auth 서버로 가던 `auth/v1/user`가 p50 129ms·p90 353ms였다.
 * Node 프록시는 **함수**로 배포되어 `icn1`(서울)에서 돌고, DB(Supabase 서울)와 같은 동네에서 세션을 본다.
 */
export async function proxy(request: NextRequest) {
    return await updateSession(request)
}

export const config = {
    // _next/static, _next/image, favicon, 이미지 파일은 제외하고 나머지 모든 경로에 프록시 적용.
    // 모든 페이지 요청마다 세션을 확인·갱신하므로(getClaims — 평소엔 서명 검증만, 만료가 가까우면 Auth 서버에 갱신 요청) 인증이 필요 없는 정적 경로는 반드시 제외.
    // 프리패치 요청은 빼지 않는다 — 빠진 요청이 만료 토큰으로 Server Component에 닿으면 거기서 갱신이 일어나는데 쿠키를 쓸 수 없어 세션이 끊길 수 있다.
    // PWA의 서비스 워커(`/sw.js` — 브라우저가 새로 열 때마다 바뀌었는지 확인한다)와 매니페스트도 로그인과 상관없다.
    // `/api/health`(깨우기 핑)는 일부러 뺀다 — 프록시를 따뜻하게 두는 것이 그 핑의 목적이라 프록시를 지나가야 한다(DB는 안 건드린다).
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|sw\\.js$|manifest\\.webmanifest$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
