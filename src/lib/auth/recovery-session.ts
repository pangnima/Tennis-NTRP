/**
 * 비밀번호 재설정 세션 판정 — `/reset-password`는 **재설정 메일 링크로 들어온 세션만** 받는다(11-30).
 *
 * 전에는 로그인 여부만 봐서, 로그인된 기기만 있으면 현재 비밀번호 없이 비밀번호를 바꿀 수 있었다.
 * 이제 세션이 **메일 링크를 검증해서 만들어졌는지**를 서명된 JWT의 `amr`(인증 수단 기록)에서 읽는다 — 그 기록이
 * 최근(기본 30분)일 때만 재설정 세션으로 본다. 평소 로그인 세션(`password`·`oauth`)은 내 정보의 비밀번호 변경
 * (현재 비밀번호 확인)으로.
 *
 * ⚠ 수단 이름은 `otp`다(11-30 dev에서 실측) — 우리처럼 `verifyOtp({ token_hash })`로 검증하면 재설정 링크도 `otp`로
 * 기록된다. 문서의 `recovery`는 다른 흐름(PKCE)의 값이라 둘 다 받는다. `/auth/confirm`이 받는 링크는 재설정과
 * 이메일 변경 확인뿐이고, 이메일 변경은 현재 비밀번호를 넣어야 시작되므로 `otp` 세션은 곧 메일함 주인이다.
 */

export const RECOVERY_MAX_AGE_SEC = 30 * 60
/** 서버·Supabase 시계 차이 허용 */
const CLOCK_SKEW_SEC = 60

/** 메일 링크 검증으로 만든 세션의 `amr.method` */
const MAIL_LINK_METHODS: ReadonlySet<string> = new Set(['otp', 'recovery'])

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

export function isRecentRecovery(amr: unknown, nowSec: number, maxAgeSec: number = RECOVERY_MAX_AGE_SEC): boolean {
    if (!Array.isArray(amr)) return false
    return amr.some((entry) => {
        if (!isRecord(entry) || typeof entry.method !== 'string' || !MAIL_LINK_METHODS.has(entry.method)) return false
        const at = entry.timestamp
        if (typeof at !== 'number' || !Number.isFinite(at)) return false
        return at <= nowSec + CLOCK_SKEW_SEC && nowSec - at <= maxAgeSec
    })
}

/**
 * `/auth/confirm`이 받는 메일 링크 종류 — 우리가 보내는 메일 둘뿐이다: 비밀번호 재설정(= 아이디 확인) ·
 * 이메일 변경 확인. 가입 확인·매직 링크 등 다른 type은 거절한다(보내지 않는 메일의 링크가 세션을 만들지 않게).
 */
export type ConfirmType = 'recovery' | 'email_change'

export function parseConfirmType(raw: string | null | undefined): ConfirmType | null {
    return raw === 'recovery' || raw === 'email_change' ? raw : null
}

/** 링크를 검증한 뒤 보낼 곳 — 재설정은 새 비밀번호 화면, 이메일 변경은 바뀐 주소가 보이는 내 정보 */
export const CONFIRM_DESTINATION: Readonly<Record<ConfirmType, string>> = {
    recovery: '/reset-password',
    email_change: '/profile/settings',
}
