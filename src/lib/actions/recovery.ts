'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

import { AUTH_MAIL_ENABLED } from '@/lib/auth/auth-mail-mode'
import { lookupFailureMessage, mapAuthError, PASSWORD_RESET_NOTICE } from '@/lib/auth/auth-error-messages'
import { looksLikeEmail, normalizeEmail } from '@/lib/auth/email'
import type { FindIdResult } from '@/lib/auth/find-id'
import { classifyLoginInput } from '@/lib/auth/login-id'
import { PASSWORD_MISMATCH_MESSAGE, validatePassword } from '@/lib/auth/password-policy'
import { recoveryState } from '@/lib/auth/recovery-guard'
import { lookupFindId, lookupLoginEmail, sendRecoveryMail } from '@/lib/auth/server-lookup'
import { createClient } from '@/lib/supabase/server'

/** 아이디·비밀번호 찾기 — 로그인 전 계정 되찾기 액션 한 벌(11-30, `auth.ts`에서 분리). 조회는 `server-lookup`만 한다 */

const MAIL_OFF_MESSAGE = '지금은 메일을 보내지 않습니다. 운영자에게 문의해 주세요.'

export type FindIdActionState = { error?: string; result?: FindIdResult; query?: { name: string; email: string } }

/**
 * 아이디 찾기 — 이름 + 이메일이 맞으면 **가린** 아이디나 소셜 가입 표시를 돌려준다(원문은 서버에도 오지 않는다).
 * `query`는 결과 카드의 [메일로 받기]가 같은 값으로 다시 확인하도록 돌려준다.
 * 이름은 `validateName`(숫자 금지)을 보지 않는다 — 이름에 숫자가 있는 기존 계정도 찾아야 한다.
 */
export async function findLoginIdAction(_prev: FindIdActionState | null, formData: FormData): Promise<FindIdActionState> {
    const name = ((formData.get('name') as string | null) ?? '').trim()
    const email = normalizeEmail(formData.get('email') as string | null)
    if (!name) return { error: '이름을 입력해 주세요.' }
    if (!looksLikeEmail(email)) return { error: '이메일 형식이 올바르지 않습니다.' }

    const lookup = await lookupFindId(name, email)
    if ('failure' in lookup) return { error: lookupFailureMessage(lookup) }
    return { result: lookup.result, query: { name, email } }
}

export type MailActionState = { error?: string; success?: boolean }

/**
 * 아이디 찾기의 [메일로 받기] — 이름 + 이메일을 서버에서 다시 확인하고, 아이디가 있는 계정이면 재설정 메일 한 통.
 * 링크를 열면 `/reset-password`가 전체 아이디를 보여 준다. 결과와 무관하게 같은 답을 준다(존재 여부 비노출).
 */
export async function sendLoginIdMailAction(rawName: string, rawEmail: string): Promise<MailActionState> {
    if (!AUTH_MAIL_ENABLED) return { error: MAIL_OFF_MESSAGE }
    const name = String(rawName ?? '').trim()
    const email = normalizeEmail(String(rawEmail ?? ''))
    if (!name || !looksLikeEmail(email)) return { success: true }

    const lookup = await lookupFindId(name, email)
    if ('failure' in lookup) return { error: lookupFailureMessage(lookup) }
    if (lookup.result.kind !== 'login_id') return { success: true }

    const mail = await sendRecoveryMail(email)
    if ('failure' in mail) return { error: lookupFailureMessage(mail) }
    return { success: true }
}

/**
 * 비밀번호 찾기 — 아이디를 받아 가입한 이메일로 재설정 링크를 보낸다.
 * 아이디가 없거나 형식이 틀려도 같은 화면을 준다("없는 아이디"를 말하면 열거가 된다).
 */
export async function requestPasswordResetAction(_prev: MailActionState | null, formData: FormData): Promise<MailActionState> {
    // 노출 조건과 짝을 맞춘 가드 — 화면이 폼을 감춘 동안 액션도 거절한다
    if (!AUTH_MAIL_ENABLED) return { error: MAIL_OFF_MESSAGE }

    const input = classifyLoginInput(formData.get('identifier') as string | null)
    if (input.kind !== 'login_id') return input.kind === 'email' ? { error: '이메일이 아니라 아이디를 입력해 주세요.' } : { success: true }

    const lookup = await lookupLoginEmail(input.loginId)
    if ('failure' in lookup) return { error: lookupFailureMessage(lookup) }
    if (!lookup.email) return { success: true }

    const mail = await sendRecoveryMail(lookup.email)
    if ('failure' in mail) return { error: lookupFailureMessage(mail) }
    return { success: true }
}

/**
 * 새 비밀번호 저장 — **재설정 링크로 들어온 세션만** 받는다(`recoveryState` — 화면과 같은 판정). 평소 로그인 세션은
 * 내 정보의 비밀번호 변경(현재 비밀번호 확인)을 써야 한다. 저장하면 모든 기기에서 로그아웃시키고 로그인으로 보낸다.
 */
export async function resetPasswordAction(_prev: { error: string } | null, formData: FormData): Promise<{ error: string } | null> {
    const supabase = await createClient()
    const state = await recoveryState(supabase)
    if (state === 'none') return { error: '재설정 세션이 만료되었습니다. 다시 시도해 주세요.' }
    if (state === 'normal') {
        return { error: '재설정 링크로 들어온 경우에만 여기서 비밀번호를 바꿀 수 있습니다. 링크를 다시 요청해 주세요.' }
    }

    const newPassword = formData.get('new_password') as string
    const weak = validatePassword(newPassword)
    if (weak) return { error: weak }
    if (newPassword !== formData.get('confirm_password')) return { error: PASSWORD_MISMATCH_MESSAGE }

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) return { error: mapAuthError(error.message) }

    // 비밀번호를 잃어버린 사람의 다른 기기 세션도 함께 끊는다
    await supabase.auth.signOut({ scope: 'global' })
    revalidatePath('/', 'layout')
    redirect(`/login?notice=${PASSWORD_RESET_NOTICE}`)
}
