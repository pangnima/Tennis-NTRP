/**
 * 앱 안 브라우저(인앱 웹뷰) 판정 — 순수 함수(12-01).
 *
 * 구글은 앱에 박힌 웹뷰에서 온 로그인 요청을 막는다(`403 disallowed_useragent`). 초대 링크는 카카오톡으로 오가므로
 * 카카오톡 안에서 [Google로 계속하기]를 누르면 구글의 오류 화면만 본다. 그래서 그런 브라우저에서는 구글 버튼 대신
 * "다른 브라우저로 열어 달라"고 말한다. 카카오 로그인은 막히지 않는다.
 *
 * 판정은 User-Agent의 알려진 표식만 본다 — 모르는 앱은 null(평소대로 버튼을 그린다).
 */
export type InAppBrowser = 'kakaotalk' | 'other'

const OTHER_MARKERS: readonly RegExp[] = [
    /Instagram/i,
    /FBAN|FBAV|FB_IAB/,   // 페이스북
    /NAVER\(inapp/i,      // 네이버 앱
    /\bLine\//,           // 라인
    /DaumApps/i,
    /; wv\)/,             // 안드로이드 WebView 표식
]

export function detectInAppBrowser(userAgent: string | null | undefined): InAppBrowser | null {
    if (!userAgent) return null
    if (/KAKAOTALK/i.test(userAgent)) return 'kakaotalk'
    return OTHER_MARKERS.some((re) => re.test(userAgent)) ? 'other' : null
}

/**
 * 카카오톡 안 브라우저에서 지금 주소를 기기의 기본 브라우저로 여는 주소.
 * ⚠ 카카오 공식 문서로 확인한 값이 아니다(널리 쓰이는 방식) — 안 열리는 기기가 있으면 호출부의 안내 문구가 남는다.
 */
export function kakaoTalkExternalUrl(currentUrl: string): string {
    return `kakaotalk://web/openExternal?url=${encodeURIComponent(currentUrl)}`
}
