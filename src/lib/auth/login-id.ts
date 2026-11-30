/**
 * 로그인 아이디 규칙 — DB `users_login_id_check`(0085)의 거울.
 *
 * 영문 소문자·숫자·밑줄 4~20자. 대문자는 오류가 아니라 **소문자로 정규화**한다(트리거도 같은 정규화).
 * **로그인은 아이디만 받는다**(11-30, 0113) — 이메일은 아이디·비밀번호 찾기 채널이다. 아이디에는 `@`가 들어갈 수 없어
 * 이메일을 넣은 사람에게는 형식만 보고 「아이디로 로그인합니다」라고 말한다(가입 여부는 드러나지 않는다).
 * 가입 시 1회 입력 후 변경 불가(이름과 같은 정책, 앱 가드). 유일성의 권위는 `users_login_id_unique_idx`.
 */

export const LOGIN_ID_MIN_LEN = 4
export const LOGIN_ID_MAX_LEN = 20

/** DB CHECK와 같은 표현식 */
export const LOGIN_ID_PATTERN = /^[a-z0-9_]{4,20}$/

export const LOGIN_ID_TAKEN_MESSAGE = '이미 사용 중인 아이디입니다.'

/** 앞뒤 공백 제거 + 소문자 */
export function normalizeLoginId(value: string | null | undefined): string {
    return (value ?? '').trim().toLowerCase()
}

/** 규칙을 지키면 null, 아니면 사용자에게 보일 문구. 정규화된 값을 넘길 것 */
export function validateLoginId(loginId: string): string | null {
    if (loginId.length === 0) return '아이디를 입력해 주세요.'
    if (loginId.length < LOGIN_ID_MIN_LEN) return `아이디는 ${LOGIN_ID_MIN_LEN}자 이상이어야 합니다.`
    if (loginId.length > LOGIN_ID_MAX_LEN) return `아이디는 ${LOGIN_ID_MAX_LEN}자 이하여야 합니다.`
    if (!LOGIN_ID_PATTERN.test(loginId)) return '아이디는 영문 소문자·숫자·밑줄(_)만 쓸 수 있습니다.'
    return null
}

/** 로그인 칸에 이메일을 넣었을 때 — 옛 습관(이메일 로그인)을 바로잡는 안내 */
export const LOGIN_WITH_EMAIL_MESSAGE = '이메일이 아니라 아이디로 로그인합니다. 아이디가 기억나지 않으면 아이디 찾기를 이용해 주세요.'

export type LoginInput = { kind: 'login_id'; loginId: string } | { kind: 'email' } | { kind: 'invalid' }

/** 로그인 칸의 값을 가른다 — `@`가 있으면 이메일(아이디에는 들어갈 수 없다), 규칙에 맞으면 정규화된 아이디 */
export function classifyLoginInput(raw: string | null | undefined): LoginInput {
    const value = (raw ?? '').trim()
    if (value.includes('@')) return { kind: 'email' }
    const loginId = normalizeLoginId(value)
    return validateLoginId(loginId) ? { kind: 'invalid' } : { kind: 'login_id', loginId }
}
