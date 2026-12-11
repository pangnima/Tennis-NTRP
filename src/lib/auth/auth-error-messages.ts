// Supabase Auth가 반환하는 영문 에러 메시지를 사용자용 한글 메시지로 변환한다.
// signInWithPassword / signUp / resetPasswordForEmail / updateUser 등 인증 액션 공용.

import { PASSWORD_POLICY_MESSAGE } from '@/lib/auth/password-policy'

/** 로그인 실패 문구 — 아이디·이메일이 없을 때도 같은 말을 해야 한다(0085, 존재 여부 비노출) */
export const INVALID_CREDENTIALS_MESSAGE = '아이디 또는 비밀번호가 올바르지 않습니다.'

// 부분 일치(소문자 비교) 규칙 — Supabase 메시지가 버전에 따라 미세하게 달라질 수 있어
// 정확 일치 대신 핵심 키워드 포함 여부로 매핑한다.
const ERROR_RULES: ReadonlyArray<{ match: string; message: string }> = [
    { match: 'invalid login credentials', message: INVALID_CREDENTIALS_MESSAGE },
    { match: 'email not confirmed', message: '이메일 인증이 완료되지 않았습니다. 메일함을 확인해 주세요.' },
    { match: 'user already registered', message: '이미 가입된 이메일입니다.' },
    { match: 'already been registered', message: '이미 가입된 이메일입니다.' },
    // 비밀번호 규칙 둘 — 앱 검사(`validatePassword`)를 우회한 제출만 여기까지 온다. 문구는 정책 단일 출처.
    { match: 'password should be at least', message: PASSWORD_POLICY_MESSAGE },
    { match: 'password should contain at least one character', message: PASSWORD_POLICY_MESSAGE },
    { match: 'unable to validate email address', message: '이메일 형식이 올바르지 않습니다.' },
    { match: 'invalid email', message: '이메일 형식이 올바르지 않습니다.' },
    { match: 'email rate limit exceeded', message: '잠시 후 다시 시도해 주세요.' },
    { match: 'for security purposes', message: '잠시 후 다시 시도해 주세요.' },
    { match: 'over_email_send_rate_limit', message: '잠시 후 다시 시도해 주세요.' },
    // 비밀번호 변경에서 새 비밀번호가 현재와 같을 때 — 실제 문장은 'New password should be different from the old password.'(F-16).
    // 옛 키('same as the old password')는 버전 차이에 대비해 남긴다.
    { match: 'different from the old password', message: '기존 비밀번호와 다른 비밀번호를 입력해 주세요.' },
    { match: 'same as the old password', message: '기존 비밀번호와 다른 비밀번호를 입력해 주세요.' },
    // handle_new_user 트리거가 CHECK·유니크에 걸려 가입이 롤백된 경우(0079·0085). 서버 액션이 signUp 전에
    // 같은 검사를 하므로 동시 제출의 경합에서만 여기까지 온다.
    { match: 'database error saving new user', message: '가입 정보가 방금 다른 회원과 겹쳤습니다. 아이디·닉네임을 확인하고 다시 시도해 주세요.' },
]

const FALLBACK_MESSAGE = '오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'

/** RPC 시도 제한(0093·0113)에 걸렸을 때 — DB가 `rate_limited`를 raise하고 PostgREST가 그 문자열을 message로 돌려준다 */
export const RATE_LIMITED_MESSAGE = '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.'

/** PostgREST 에러가 0093의 raise인지 — 서버 액션이 "없는 아이디"와 구분해 말하기 위해 */
export function isRateLimited(error: { message?: string } | null | undefined): boolean {
    return Boolean(error?.message?.includes('rate_limited'))
}

/** 로그인 전 조회(0113, `lib/auth/server-lookup.ts`)를 할 수 없을 때 — 서버 설정 문제라 사용자가 고칠 수 없다 */
export const LOOKUP_UNAVAILABLE_MESSAGE = '지금은 로그인을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.'

/** 조회 실패 → 화면 문구. 시도 제한과 서버 문제를 구분해 말한다 */
export function lookupFailureMessage(f: { failure: 'rate_limited' | 'unavailable' }): string {
    return f.failure === 'rate_limited' ? RATE_LIMITED_MESSAGE : LOOKUP_UNAVAILABLE_MESSAGE
}

/** Supabase 영문 에러 메시지를 한글로 변환한다. 미매칭 시 일반 폴백 메시지 반환. */
export function mapAuthError(message: string | null | undefined): string {
    if (!message) return FALLBACK_MESSAGE
    const lower = message.toLowerCase()
    const rule = ERROR_RULES.find((r) => lower.includes(r.match))
    return rule ? rule.message : FALLBACK_MESSAGE
}

// ── 로그인 화면이 쿼리로 받는 신호 (`/login?error=…`) ──────────────────────
// 출처가 다르다 — 위 ERROR_RULES는 **Supabase가 돌려준 영문 메시지** 전용이고, 이쪽은
// 우리 콜백 라우트·Server Action이 스스로 붙이는 코드다. 한 배열에 섞으면 "영문 포함 검사"라는
// 규칙이 깨진다(0079에서 23505를 mapAuthError에 넣지 않은 것과 같은 이유).

export const OAUTH_ERROR_PARAM = 'oauth'
export const DELETED_ERROR_PARAM = 'deleted'
/** 소셜 로그인이 아이디(비밀번호) 계정에 붙어 콜백이 거절했다(12-11 — `isSocialOnPasswordAccount`) */
export const ID_ACCOUNT_ERROR_PARAM = 'id_account'

/** 탈퇴 계정 차단 문구 — 비밀번호 로그인(loginAction)과 소셜 콜백이 같은 말을 해야 한다 */
export const DELETED_ACCOUNT_MESSAGE = '탈퇴한 계정입니다.'

const QUERY_ERROR_MESSAGES: Readonly<Record<string, string>> = {
    [OAUTH_ERROR_PARAM]: '소셜 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.',
    [DELETED_ERROR_PARAM]: DELETED_ACCOUNT_MESSAGE,
    [ID_ACCOUNT_ERROR_PARAM]: '이 이메일로 아이디 가입한 계정이 있어 구글로는 로그인할 수 없습니다. 아이디로 로그인해 주세요. 직접 가입한 적이 없다면 운영자에게 문의해 주세요.',
}

/** `?error=` 값 → 화면 문구. 모르는 값이면 null(배너를 그리지 않는다). */
export function mapAuthQueryError(code: string | null | undefined): string | null {
    if (!code) return null
    return QUERY_ERROR_MESSAGES[code] ?? null
}

// ── 로그인 화면이 쿼리로 받는 **안내** (`/login?notice=…`) ──────────────────
// 오류가 아니라 "방금 끝난 일"이다 — 탈퇴·재설정은 끝나면 세션이 사라져 로그인 화면에 떨어지는데, 아무 말이 없으면
// 됐는지 알 수 없다(12-01). 「페이지 이동이 따르면 알리지 않는다」의 예외: 도착한 화면이 결과를 보여 주지 못한다.

export const PASSWORD_RESET_NOTICE = 'password_reset'
export const ACCOUNT_DELETED_NOTICE = 'account_deleted'

const QUERY_NOTICE_MESSAGES: Readonly<Record<string, string>> = {
    [PASSWORD_RESET_NOTICE]: '비밀번호를 바꿨습니다. 새 비밀번호로 로그인해 주세요.',
    [ACCOUNT_DELETED_NOTICE]: '탈퇴가 완료되었습니다. 그동안 이용해 주셔서 감사합니다.',
}

/** `?notice=` 값 → 화면 문구. 모르는 값이면 null. */
export function mapAuthQueryNotice(code: string | null | undefined): string | null {
    if (!code) return null
    return QUERY_NOTICE_MESSAGES[code] ?? null
}

// ── 비밀번호 찾기 화면이 쿼리로 받는 신호 (`/forgot-password?error=…`) ────────
// `/auth/confirm`이 만료·재사용된 재설정 링크를 이곳으로 돌려보낸다(Week 61). 위 QUERY_ERROR_MESSAGES는
// 로그인 화면 전용이라 섞지 않는다 — 착지 화면이 다르면 상수도 따로 둔다.

export const RESET_EXPIRED_ERROR_PARAM = 'expired'

const RESET_QUERY_ERROR_MESSAGES: Readonly<Record<string, string>> = {
    [RESET_EXPIRED_ERROR_PARAM]: '재설정 링크가 만료되었거나 이미 사용되었습니다. 다시 요청해 주세요.',
}

/** `/forgot-password?error=` 값 → 화면 문구. 모르는 값이면 null. */
export function mapResetQueryError(code: string | null | undefined): string | null {
    if (!code) return null
    return RESET_QUERY_ERROR_MESSAGES[code] ?? null
}
