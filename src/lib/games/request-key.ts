/**
 * 직접 기록의 **요청 키**(0145) — 저장은 됐는데 응답만 끊긴 [경기 저장]을 다시 눌러도 한 번만 저장되게 한다.
 * 같은 내용의 재시도는 같은 키, 내용을 고치면 새 키다(고쳐서 다시 저장하는 것은 새 기록이다).
 * 서버(`record_game_once`)는 같은 회원의 같은 키를 한 번만 저장하고 두 번째부터는 처음의 결과를 돌려준다.
 */
export type RequestKey = { key: string; body: string }

/** DB `request_keys_key_check`의 거울 — 8~64자 */
export const REQUEST_KEY_MIN = 8
export const REQUEST_KEY_MAX = 64

/** 새 키 — 보안 문맥이 아니어서 `randomUUID`가 없는 브라우저에서도 만든다(추측을 막는 값이 아니라 겹치지 않으면 되는 값이다) */
export function makeRequestKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
    return `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`
}

/** 이번 제출의 키 — 직전 제출과 내용(`body`)이 같으면 그 키를 다시 쓴다 */
export function requestKeyFor(prev: RequestKey | null, body: string, make: () => string = makeRequestKey): RequestKey {
    return prev && prev.body === body ? prev : { key: make(), body }
}
