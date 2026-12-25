/**
 * **받아 둔 화면을 언제 다시 받나**(12-23 오너 결정 — 「탭은 즉시, 내용은 뒤에서」 · `docs/perf/navigation-latency.md` 4.5).
 *
 * 하단 탭의 네 칸이 가는 곳(홈 · 매칭 리스트 · 모임의 첫 화면(클럽, 닫힌 배포는 커뮤니티) · 내 통계)은 셸이 뜨면 **통째로 미리 받아 둔다**(`NavItem.prefetchFull`).
 * 그래서 탭을 누르면 서버를 기다리지 않고 받아 둔 화면이 바로 선다 — 대신 그 화면은 받아 둔 때의 값이다.
 * 여기의 규칙이 「이 화면은 낡았으니 보인 뒤에 뒤에서 다시 받는다」를 정한다. 다시 받는 손은 `components/common/freshness.tsx`.
 *
 * 견주는 시각은 **서버 시각끼리**다(`requestNow()` — 한 요청 안에서는 셸과 본문이 같은 값을 받는다). 기기 시계가 틀려도
 * 판정이 흔들리지 않게, 기기 시각은 서버 시각을 본 순간의 차(`clockOffset`)로만 쓴다.
 */

/** 받아 둔 화면을 새것으로 보는 시간 — 이보다 오래됐으면 보인 뒤에 다시 받는다 */
export const FRESH_FOR_MS = 30_000
/** 같은 주소를 저절로 다시 받는 최소 간격 — 판정이 어긋나도 되풀이되지 않게 하는 안전판 */
export const AUTO_REFRESH_GAP_MS = 10_000
/** 이만큼 숨어 있다 돌아오면 읽는 화면을 다시 받는다(다른 앱을 보다 온 것 — 잠깐 내린 알림 창은 아니다) */
export const RETURN_AFTER_HIDDEN_MS = 30_000
/** 돌아온 직후에는 회선이 막 깨어나는 중이다 — 이만큼 기다렸다가 받는다 */
export const RETURN_DELAY_MS = 400
/** 내가 부른 다시 받기의 결과가 이 안에 오면 「내 쓰기」가 아니라 그 다시 받기로 본다 */
export const OWN_REFRESH_WINDOW_MS = 15_000

/**
 * 기기 시각과 서버 시각의 차 — 서버 시각을 볼 때마다 가장 작은 값을 남긴다.
 * 본 값에는 「시계 차 + 오는 데 걸린 시간」이 섞여 있고, 받아 둔 지 오래된 화면이면 그 나이까지 얹힌다. 최솟값이 시계 차에 가장 가깝다.
 */
export function clockOffset(prev: number | null, clientNow: number, serverStamp: number): number {
    const seen = clientNow - serverStamp
    return prev === null ? seen : Math.min(prev, seen)
}

export type ArrivalFreshness = 'fresh' | 'old' | 'before-write'

/**
 * 도착한 화면이 낡았나.
 *   · `before-write` — 내가 무언가를 쓴(서버 액션이 화면을 다시 그린) 시각보다 먼저 그려진 화면. 내 글 · 내 신청이 빠져 있을 수 있다
 *   · `old` — 그려진 지 `FRESH_FOR_MS`가 넘었다(남이 바꾼 것 · 시간이 바꾼 것)
 * 방금 서버에서 받은 화면은 둘 다 아니다 — 다시 받지 않는다.
 */
export function arrivalFreshness(input: { renderedAt: number; lastWriteAt: number | null; serverNow: number }): ArrivalFreshness {
    if (input.lastWriteAt !== null && input.renderedAt < input.lastWriteAt) return 'before-write'
    if (input.serverNow - input.renderedAt > FRESH_FOR_MS) return 'old'
    return 'fresh'
}

/** 이 주소를 지금 저절로 다시 받아도 되나 — 방금 받았으면 건너뛴다 */
export function canAutoRefresh(lastAt: number | undefined, now: number): boolean {
    return lastAt === undefined || now - lastAt >= AUTO_REFRESH_GAP_MS
}

/** 셸이 새로 그려졌다 — 내가 부른 다시 받기의 결과인가(아니면 서버 액션 · 문서 로드, 곧 「쓰기」로 본다) */
export function isOwnRefresh(ownRefreshAt: number | null, now: number): boolean {
    return ownRefreshAt !== null && now - ownRefreshAt < OWN_REFRESH_WINDOW_MS
}

const READING_PATHS = new Set(['/home', '/matches', '/games', '/ranking', '/community', '/clubs', '/messages', '/me/notifications'])
/** 통계(`/profile/<회원 id>`) — 내 정보(`/profile/settings`)는 입력 화면이라 아니다 */
const STATS_PATH = /^\/profile\/(?!settings$)[^/]+$/

/**
 * **읽는 화면**인가 — 돌아왔을 때 저절로 다시 받아도 되는 곳.
 * 목록 · 통계처럼 보기만 하는 화면만 든다. 적는 화면(게임 기록 · 매칭 만들기 · 글쓰기 · 내 정보)과 보드 · 댓글 · 쪽지 입력 칸이 있는
 * 상세 화면(매칭룸 · 글 · 쪽지 대화)은 뺀다 — 적던 값을 다시 그리기가 건드리면 안 된다. 새 화면을 더하면 여기에 넣을지 정한다.
 */
export function isReadingPath(pathname: string): boolean {
    const path = pathname.replace(/\/+$/, '') || '/'
    return READING_PATHS.has(path) || STATS_PATH.test(path)
}

/** 숨어 있다 돌아왔다 — 다시 받을까 */
export function shouldRefreshOnReturn(input: { hiddenMs: number; pathname: string; online: boolean }): boolean {
    return input.online && input.hiddenMs >= RETURN_AFTER_HIDDEN_MS && isReadingPath(input.pathname)
}
