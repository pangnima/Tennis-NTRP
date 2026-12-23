import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

/**
 * 요청 앞단 — 세션 갱신 + 보호 라우트 리다이렉트(`lib/supabase/middleware.ts`).
 *
 * Next 16에서 `middleware.ts`가 `proxy.ts`로 바뀌었다(파일 이름·내보내는 함수 이름). **런타임도 Edge가 아니라 Node.js다**
 * — `runtime`을 따로 적을 수 없고, 적으면 빌드가 거부한다(node_modules/next/dist/docs `proxy.md` 「Runtime」).
 *
 * 어디서 도나(12-17 밤 운영 실측으로 바로잡음 — `docs/perf/navigation-latency.md` 4.3): 프록시(Vercel Routing Middleware)는
 * **함수 리전 설정(`vercel.json` `regions: ["icn1"]`)과 무관하게** 요청 가까운 리전에서 돈다 — Vercel 문서 「Routing Middleware는
 * 리전 설정과 상관없이 모든 리전에 배포되고, Hobby는 더 적은 리전에서 돈다」. 그래서 한국 요청의 프록시는 운영에서 **`sin1`(싱가포르)** 이고
 * 페이지 함수는 icn1이다(옛 Edge 미들웨어도 SIN). 5단계에서 「Node 프록시 = 함수 = 서울」로 본 것은 틀린 전제였다 — `proxy.ts`로 옮긴 것은
 * Next 16 규약(이름 · Node 런타임 · `middleware` 폐기 경고)으로서 맞고, 서울로 옮기는 효과는 없다.
 * 프록시를 지나는 요청은 그 왕복 값(CDN HIT 기준 약 0.1~0.25초)을 문다 — 그래서 세션이 필요 없는 공개 정적 경로는 matcher에서 뺀다.
 *
 * `x-ntrp-proxy-region`은 그 판정을 눈으로 하려고 붙인다 — 리다이렉트처럼 페이지 함수를 지나지 않는 응답은
 * `x-vercel-id`에 리전이 안 붙어서, 프록시가 어디서 돌았는지 응답만으로는 알 수 없었다(12-17 프리뷰 실측).
 * `process.env.VERCEL_REGION`이 비면 로컬이다(실행할 때 읽는다 — 빌드 결과에 값이 박히지 않음을 확인). 값은 리전 이름뿐이다.
 */
const PROXY_REGION = process.env.VERCEL_REGION ?? 'local'

export async function proxy(request: NextRequest) {
    const response = await updateSession(request)
    response.headers.set('x-ntrp-proxy-region', PROXY_REGION)
    return response
}

export const config = {
    // _next/static, _next/image, favicon, 이미지 파일은 제외하고 나머지 모든 경로에 프록시 적용.
    // 모든 페이지 요청마다 세션을 확인·갱신하므로(getClaims — 평소엔 서명 검증만, 만료가 가까우면 Auth 서버에 갱신 요청) 인증이 필요 없는 경로는 반드시 제외.
    // 프리패치 요청은 빼지 않는다 — 빠진 요청이 만료 토큰으로 Server Component에 닿으면 거기서 갱신이 일어나는데 쿠키를 쓸 수 없어 세션이 끊길 수 있다.
    // PWA의 서비스 워커(`/sw.js`)와 매니페스트도 로그인과 상관없다.
    // **공개 정적 경로도 뺀다**(12-17 밤): `/guide`·`/terms`·`/privacy`·`/bracket`(쿠키를 읽지 않는 정적 화면 — 로그인 회원도 리다이렉트할 일이 없다)
    // · `robots.txt`·`sitemap.xml`·`opengraph-image`(루트·초대 링크의 카드 둘 다 — 12-18) · `/api/health`(깨우기 핑)·`/api/keepalive`(Cron)·`/api/push/dispatch`(DB가 부르는 POST).
    // 프록시는 싱가포르에서 돌아 CDN HIT도 0.1~0.25초가 붙었다(프록시 밖 `/sw.js`는 약 40ms). `/`(로그인 회원 → /home)와 인증 화면은 남긴다.
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|sw\\.js$|manifest\\.webmanifest$|guide$|terms$|privacy$|bracket$|robots\\.txt$|sitemap\\.xml$|.*opengraph-image|api/(?:health|keepalive|push/dispatch|weekly-report)$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
