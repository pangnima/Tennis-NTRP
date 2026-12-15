/**
 * 비회원 **전용 초대 링크**(12-15 오너 결정) — `/matches/join/<초대 토큰>?g=<꼬리표>`.
 *
 * 명단에 비회원이 여럿이면 초대 화면에서 남의 이름을 고르는 실수가 난다. 호스트가 비회원 줄의 [링크 복사]로 그 사람만의
 * 링크를 건네면, 받은 사람은 이름을 고르지 않고 「OO님으로 보고 있습니다」에서 시작한다(로그인한 회원이면 바로 승계).
 *
 * 꼬리표는 **`sha256(초대 토큰 + 이름)`의 앞 12자**다 — 저장하지 않고, 서버가 명단의 이름마다 같은 값을 만들어 맞춰 본다.
 *   · 주소에 이름도 비회원 id도 나오지 않는다(id는 [참가 취소]의 열쇠라 싣지 않는다 — 0109)
 *   · 권한은 **초대 화면에서 그 이름을 누른 것과 같다**(`invite_me` 쿠키). 초대 토큰을 아는 사람만 만들 수 있고,
 *     토큰을 아는 사람은 어차피 이름을 고를 수 있다 — 새로 여는 문이 없다. 그래서 DB에 토큰 테이블을 두지 않았다
 *   · 이름을 바꿀 수는 없으니(빼고 다시 넣는다) 꼬리표가 가리키는 자리는 하나다. 승계됐거나 빠진 이름의 링크는 공용 링크처럼 열린다
 * `node:crypto`를 쓰므로 서버에서만 부른다(클라이언트 번들에 들어가면 빌드가 멈춘다) — 화면에는 만든 주소만 내려 준다.
 */
import { createHash } from 'node:crypto'

/** 전용 링크의 쿼리 이름 */
export const GUEST_LINK_PARAM = 'g'
const REF = /^[0-9a-f]{12}$/
/** 로그인·가입 뒤 돌아갈 곳(`next`)에 실린 초대 링크 — 공용(`/matches/join/<token>`)과 전용(`…?g=<꼬리표>`) */
const LANDING = /^\/matches\/join\/([0-9A-Za-z]{8,64})(?:\?g=([0-9A-Za-z]{0,64}))?$/

export function guestLinkRef(token: string, name: string): string {
    return createHash('sha256').update(`${token}\n${name}`).digest('hex').slice(0, 12)
}

/** 그 비회원의 전용 링크(경로) — 화면이 `location.origin`을 붙여 복사한다 */
export function guestLinkPath(token: string, name: string): string {
    return `/matches/join/${token}?${GUEST_LINK_PARAM}=${guestLinkRef(token, name)}`
}

/** 꼬리표가 가리키는 명단의 비회원 이름 — 모양이 다르거나 그 이름이 명단에 없으면 null(공용 링크처럼 다룬다) */
export function findGuestNameByRef(token: string, names: readonly string[], ref: string | null | undefined): string | null {
    if (!ref || !REF.test(ref)) return null
    return names.find((name) => guestLinkRef(token, name) === ref) ?? null
}

/** `next`가 초대 링크 착지 주소면 토큰과 꼬리표를 꺼낸다 — 아니면 null(다른 화면으로 가는 `next`다) */
export function parseInviteLanding(next: string): { token: string; ref?: string } | null {
    const hit = LANDING.exec(next)
    return hit ? { token: hit[1], ref: hit[2] || undefined } : null
}
