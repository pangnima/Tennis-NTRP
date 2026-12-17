/**
 * 이동 피드백이 견주는 주소 모양 — 순수 함수(브라우저 없이 테스트한다, `navigation-key.test.ts`).
 * `navigation-feedback.tsx`(가는 중 · 다시 누름 무시)와 `navigation-watchdog.ts`(멈춘 이동의 탈출구)가 함께 쓴다.
 */

/** 이만큼(5초) 가는 중이 그대로면 라우터가 응답을 잃은 것으로 보고 전체 문서 이동으로 넘긴다 */
export const FALLBACK_MS = 5000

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
