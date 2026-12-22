import { NextResponse } from 'next/server'

/**
 * 상태 확인 주소(5단계 인프라, 12-17 — `docs/perf/navigation-latency.md` 4.3). 배포 뒤 함수가 어느 리전에서 도는지 눈으로 본다.
 *
 * **DB를 건드리지 않는다.** 처음에는 「깨우기 핑」의 자리였다 — 외부 스케줄이 몇 분마다 불러 함수를 데워 두는 것.
 * **그 핑은 두지 않는다**(오너 결정 12-17 밤). 12-23 점검으로 까닭이 하나 더 분명해졌다: 이 주소를 불러 데워지는 것은
 * **이 라우트의 함수 하나**다. ① 프록시(`src/proxy.ts`)는 이 주소를 지나지 않는다(12-17 밤에 `/api/*`를 matcher 밖으로 뺐다)
 * ② 화면 라우트들은 저마다의 함수 인스턴스에서 돌고 ③ 가장 느린 구간인 Supabase(토큰 재발급 · 식은 DB)는 닿지도 않는다.
 * 식은 길을 데우는 것은 사용자의 앱이 한다 — 탭 뿌리 미리 받기 · 복귀 때 뒤에서 갱신(문서 4.5).
 *
 * ⚠ **정적 프리렌더가 되면 리전 확인의 뜻이 없다** — CDN이 응답하면 함수는 돌지 않는다. 그래서 `force-dynamic`이고
 * `Cache-Control: no-store`다. 쿼리·DB·세션을 읽지 않으므로 부하는 사실상 0이다.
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
