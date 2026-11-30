import 'server-only'

import { headers } from 'next/headers'

import { isRateLimited } from '@/lib/auth/auth-error-messages'
import { throttleSubject } from '@/lib/auth/client-ip'
import { parseFindIdResult, type FindIdResult } from '@/lib/auth/find-id'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

/**
 * 로그인 전 계정 조회(0113) — 아이디 → 로그인 이메일, 아이디 찾기, 찾기 메일 발송 횟수.
 *
 * 두 RPC는 service_role만 부를 수 있다(anon이 부르면 아이디로 회원 이메일을 알아낼 수 있었다). 그래서 이
 * 파일만 `createAdminClient()`로 `.rpc()`를 부른다 — `.from()`은 쓰지 않는다. 시도 제한의 주체는 요청 헤더의
 * 접속 IP(`throttleSubject`)라 서버 액션이어도 사용자마다 따로 센다.
 *
 * ⚠ `SUPABASE_SERVICE_ROLE_KEY`가 없으면 로그인이 안 된다(`unavailable`) — 로컬 `.env.local`에도 dev 키를 둔다.
 */

export type LookupFailure = { failure: 'rate_limited' | 'unavailable' }

async function subject(): Promise<string> {
    const store = await headers()
    return throttleSubject((name) => store.get(name))
}

function adminOrNull() {
    const admin = createAdminClient()
    if (!admin) console.error('[server-lookup] SUPABASE_SERVICE_ROLE_KEY가 없어 로그인 전 조회를 할 수 없습니다.')
    return admin
}

function failureOf(error: { message?: string }): LookupFailure {
    if (isRateLimited(error)) return { failure: 'rate_limited' }
    console.error('[server-lookup] RPC 실패:', error.message)
    return { failure: 'unavailable' }
}

/** 정규화·검증된 아이디 → 로그인 이메일. 없는 아이디(·탈퇴)는 `email: null` */
export async function lookupLoginEmail(loginId: string): Promise<{ email: string | null } | LookupFailure> {
    const admin = adminOrNull()
    if (!admin) return { failure: 'unavailable' }
    const { data, error } = await admin.rpc('resolve_login_email', { p_login_id: loginId, p_subject: await subject() })
    if (error) return failureOf(error)
    return { email: data ?? null }
}

/** 이름 + 이메일 → 가린 아이디 또는 소셜 가입 표시(원문 아이디는 DB 밖으로 나오지 않는다) */
export async function lookupFindId(name: string, email: string): Promise<{ result: FindIdResult } | LookupFailure> {
    const admin = adminOrNull()
    if (!admin) return { failure: 'unavailable' }
    const { data, error } = await admin.rpc('find_login_id', { p_name: name, p_email: email, p_subject: await subject() })
    if (error) return failureOf(error)
    return { result: parseFindIdResult(data) }
}

/** 한 주소에 보내는 찾기 메일 — 시간당 3통(한 사람이 프로젝트 전체의 메일 한도를 태우지 못하게) */
const MAIL_PER_ADDRESS_PER_HOUR = 3

/**
 * 비밀번호 재설정 메일(= 아이디 확인 메일) 한 통. 링크는 Reset Password 템플릿이 Site URL로 만든다 — redirectTo를
 * 넘기지 않는다(허용 목록에 없으면 조용히 Site URL로 바뀌어 링크가 깨진다). 결과는 호출부가 말하지 않는다(존재 여부 비노출).
 */
export async function sendRecoveryMail(email: string): Promise<{ sent: boolean } | LookupFailure> {
    const admin = adminOrNull()
    if (!admin) return { failure: 'unavailable' }
    const { error: throttleError } = await admin.rpc('throttle_hit', {
        p_bucket: 'recovery_mail',
        p_limit: MAIL_PER_ADDRESS_PER_HOUR,
        p_window: '1 hour',
        p_subject: `mail:${email}`,
    })
    if (throttleError) return failureOf(throttleError)

    const supabase = await createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    if (error) console.error('[server-lookup] 재설정 메일 실패:', error.message)
    return { sent: !error }
}
