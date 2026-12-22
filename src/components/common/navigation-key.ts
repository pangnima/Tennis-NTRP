/**
 * 이동 피드백이 견주는 주소 모양 — 순수 함수(브라우저 없이 테스트한다, `navigation-key.test.ts`).
 * `navigation-feedback.tsx`(가는 중 · 다시 누름 무시)와 `navigation-watchdog.ts`(멈춘 이동의 탈출구)가 함께 쓴다.
 */

/**
 * 이만큼(8초) 가는 중이 그대로면 라우터가 응답을 잃은 것으로 보고 전체 문서 이동으로 넘긴다.
 *
 * 12-23에 5초 → 8초: 쉬었다 온 첫 이동은 **멈춘 것이 아니라 느린 것**이다(프록시 토큰 재발급 1.4초 + 함수 콜드 스타트 1.1초 +
 * 식은 DB 0.8초 — 운영 로그에서 서버 구간만 4.4초). 5초 시계는 거의 끝난 그 이동을 버리고 문서째 처음부터 다시 받게 했다.
 * 멈춘 이동(응답이 영영 안 오는 것)을 가르는 데는 8초로도 충분하다 — `docs/perf/navigation-latency.md` 4.5.
 */
export const FALLBACK_MS = 8000

/**
 * 링크의 href(상대·절대)를 「경로 + 검색어」 한 모양으로. 해시는 버린다(같은 화면 안의 절 이동은 이동이 아니다).
 * 다른 출처면 `null` — 그쪽은 브라우저가 문서째 가므로 앱이 지켜볼 일이 없다.
 */
export function navigationKey(href: string, origin: string): string | null {
    const url = new URL(href, origin)
    return url.origin === origin ? `${url.pathname}${url.search}` : null
}

/** 다시 누름 비교용 — 다른 출처는 전체 주소 그대로(같은 출처끼리만 같다고 본다) */
export function samePageKeyAt(href: string, origin: string): string {
    return navigationKey(href, origin) ?? new URL(href, origin).href
}
