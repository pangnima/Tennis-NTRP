/**
 * provider가 준 프로필 사진 주소를 https로(12-25 카카오 실측 — `avatar_url`이 `http://k.kakaocdn.net/…`으로 온다).
 * 우리 화면은 https라 http 그림은 섞인 콘텐츠가 된다(브라우저에 따라 막히거나 경고). 같은 호스트가 https도 받으므로 앞만 바꾼다.
 * 바꿀 것이 없으면 null — 호출부는 null이면 아무것도 쓰지 않는다.
 */
export function secureAvatarUrl(url: string | null | undefined): string | null {
    if (!url || !url.startsWith('http://')) return null
    return `https://${url.slice('http://'.length)}`
}
