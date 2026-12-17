import { NextResponse } from 'next/server'

/**
 * 깨우기 핑(5단계 인프라, 12-17 — `docs/perf/navigation-latency.md` 4.3).
 *
 * **DB를 건드리지 않는다.** 목적은 함수를 깨워 두는 것 하나다 — Hobby 플랜은 함수를 미리 데워 두지 않아(pre-warm은
 * 유료) 한동안 아무도 안 들어오면 다음 사람이 콜드 스타트 2~3초를 문다. 무료 외부 스케줄(예: GitHub Actions)이
 * 몇 분마다 이 주소를 부르면 그 함수와 **모든 요청 앞단인 프록시(Node, `src/proxy.ts`)** 가 식지 않는다.
 *
 * ⚠ **정적 프리렌더가 되면 핑의 뜻이 없다** — CDN이 응답하면 함수는 안 깨어난다. 그래서 `force-dynamic`이고
 * `Cache-Control: no-store`다. 쿼리·DB·세션을 읽지 않으므로 부하는 사실상 0이다(프록시가 하는 `getClaims`는
 * 서명 로컬 검증이라 네트워크를 쓰지 않는다).
 *
 * Supabase 무활동 정지 방지는 이 라우트가 아니라 `/api/keepalive`(Vercel Cron, 하루 1회)가 맡는다 — 그쪽은
 * 일부러 DB까지 간다. 둘을 합치지 않는 이유: 이 라우트는 몇 분마다 불릴 수 있어 DB에 닿으면 안 된다.
 */
export const dynamic = 'force-dynamic'

export async function GET() {
    return NextResponse.json(
        {
            ok: true,
            // 이 함수가 실제로 어느 리전에서 돌았는지 — 배포 뒤 눈으로 확인하는 값(icn1이면 서울)
            region: process.env.VERCEL_REGION ?? null,
            env: process.env.VERCEL_ENV ?? null,
            at: new Date().toISOString(),
        },
        { headers: { 'Cache-Control': 'no-store' } },
    )
}
