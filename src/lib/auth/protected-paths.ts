/**
 * **로그인해야 여는 화면** — 경로 앞부분 한 벌(12-16). 미들웨어의 보호 라우트(비로그인 → `/login?next=`)와
 * `robots.txt`의 막는 목록이 이 표 하나를 읽는다. 예전에는 둘이 따로 적혀 robots가 `/games`·`/ranking`·`/community`·
 * `/onboarding`을 빠뜨리고 있었다(회원의 기록·이름이 검색에 설 수 있는 화면들).
 *
 * `/onboarding`은 `(main)` 밖이지만 로그인한 사람만 쓰는 화면이라 같은 가드를 받는다(그 레이아웃 안에 두면 게이트가
 * 스스로를 리다이렉트해 루프가 된다 — `lib/profile/onboarding-gate.ts`). 공개 화면(`/`·`/guide`·`/bracket`·`/terms`·`/privacy`·
 * 인증 화면 다섯·`/invite/<token>`)은 여기 없다.
 *
 * `/friends`는 친구 초대 링크(`/friends/join/<token>`, 0158)의 자리다 — **로그인한 회원만 연다**(링크에 주인의 이름 · 사진이 있다).
 * 비로그인은 여기서 로그인으로 가고(`next`) 마치면 그 링크로 돌아온다. 클럽 초대 링크와 달리 여는 예외에 넣지 않는다.
 */
export const PROTECTED_PREFIXES = [
    '/home', '/matches', '/games', '/record', '/ranking', '/profile', '/me', '/community', '/messages', '/admin', '/onboarding', '/weekly', '/clubs', '/friends',
] as const

/**
 * 초대 링크 착지(`/matches/join/<token>`)는 `/matches` 아래지만 **보호하지 않는다**(0108) — 비로그인 방문자를 그 핸들러가
 * 초대 화면(`/invite/<token>`)으로 보낸다. 로그인으로 튕기면 회원이 아닌 사람은 무슨 링크인지도 모른 채 로그인 화면만 본다.
 * (검색에는 `/matches`와 함께 막힌다 — robots는 앞부분으로 거른다.)
 */
export const INVITE_LANDING_PREFIX = '/matches/join/'
/**
 * 클럽 초대 링크(`/clubs/join/<token>`, 0151)도 같은 까닭으로 연다 — 비로그인에게 클럽 이름 · 지역 · 인원이 적힌 카드를
 * 먼저 보이고, 로그인 · 가입 뒤 이 주소로 돌아와 [가입하기]를 누른다.
 */
export const CLUB_INVITE_PREFIX = '/clubs/join/'
const OPEN_PREFIXES = [INVITE_LANDING_PREFIX, CLUB_INVITE_PREFIX] as const

/** 이 경로가 로그인을 요구하나 — 앞부분 비교(robots의 막는 규칙과 같은 방식) */
export function isProtectedPath(path: string): boolean {
    if (OPEN_PREFIXES.some((prefix) => path.startsWith(prefix))) return false
    return PROTECTED_PREFIXES.some((prefix) => path.startsWith(prefix))
}
