'use server'

import { createClient } from '@/lib/supabase/server'
import { refresh } from 'next/cache'
import { resolveRacketBrand, normalizeRacketModel } from '@/lib/profile/signup-fields'
import { parseYearMonth, toStartDateString } from '@/lib/format/year-month'
import { checkIdentityFields, isNicknameConflict } from '@/lib/profile/identity-fields'
import { NICKNAME_TAKEN_MESSAGE } from '@/lib/profile/nickname'
import { resolveProfileImage } from '@/lib/profile/avatar-upload'
import { hasPasswordIdentity } from '@/lib/auth/account-providers'
import { PASSWORD_MISMATCH_MESSAGE, validatePassword } from '@/lib/auth/password-policy'
import { validateEmailChange } from '@/lib/auth/email-change'
import { mapAuthError } from '@/lib/auth/auth-error-messages'
import type { ActionResult } from '@/lib/actions/result'
import { clearOtherPushDevices } from '@/lib/notifications/push-device'

export type ProfileActionState = { error?: string; success?: boolean }

export async function updateProfileAction(
    _prevState: ProfileActionState | null,
    formData: FormData
): Promise<ProfileActionState | null> {
    const supabase = await createClient()
    const {
        data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { error: '로그인이 필요합니다.' }

    // 가입 폼과 같은 검증을 본다 — 여기에 없으면 가입 후 프로필에서 남의 닉네임으로 바꾸는 우회로가 남는다.
    const identity = checkIdentityFields({
        nickname: formData.get('nickname'),
        phone: formData.get('phone'),
    })
    if (!identity.ok) return { error: identity.error }

    // 테니스 시작일만 예외 — **비어 있을 때 1회** 받는다(Week 56).
    // 필수로 올리기 전에 가입한 회원은 null로 남아 있는데, 설정은 읽기 전용이고 완성 화면은
    // 재진입이 막혀 어느 화면에서도 채울 수 없었다. `completeProfileAction`의 `ntrp != null`
    // 가드와 같은 모양이고, 정책이 「변경 불가」에서 「입력 후 변경 불가」로 좁혀질 뿐이다.
    // 문구는 signupAction·completeProfileAction과 한 글자도 다르지 않아야 한다.
    const startRaw = ((formData.get('tennis_start_date') as string | null) ?? '').trim()
    let tennisStartDate: string | null = null
    if (startRaw) {
        const parsed = parseYearMonth(startRaw)
        if (!parsed) return { error: '테니스 시작일은 2022/07 형식(년/월)으로 입력해 주세요.' }
        const { data: current } = await supabase
            .from('users')
            .select('tennis_start_date')
            .eq('id', user.id)
            .single()
        if (current?.tennis_start_date != null) {
            return { error: '테니스 시작일은 이미 입력되어 변경할 수 없습니다.' }
        }
        tennisStartDate = toStartDateString(parsed)
    }

    // 올린 사진이 먼저, 없으면 고른 기본 이미지(크기·MIME은 필드와 같은 상수로 한 번 더 본다, F-15).
    // **다른 검사를 다 지난 뒤에 올린다**(12-24) — 앞에 두면 시작일 검사에 걸려 「저장 실패」인데 사진만 바뀌어 있었다
    const photo = await resolveProfileImage(supabase, user.id, formData)
    if (photo.error) return { error: photo.error }
    const profileImage = photo.image

    // 이름·성별·주력손·NTRP는 가입 시 1회 입력, 변경 불가 정책 —
    // update 대상에서 제외해 서버에서 무시한다. (ntrp를 여기 남기면 폼에 필드가 없어 매 저장마다 NULL로 덮이므로 주의)
    // 시작일도 **값이 있을 때만** 조건부로 넣는다 — 같은 이유로 무조건 넣으면 매 저장마다 NULL이 된다.
    const updates = {
        nickname: identity.values.nickname,
        phone: identity.values.phone || null,
        racket_brand: resolveRacketBrand(
            formData.get('racket_choice') as string | null,
            formData.get('racket_other') as string | null
        ),
        racket_model: normalizeRacketModel(formData.get('racket_model') as string | null),
        stats_hidden: formData.get('stats_hidden') === 'true',
        ...(profileImage ? { profile_image: profileImage } : {}),
        ...(tennisStartDate ? { tennis_start_date: tennisStartDate } : {}),
    }

    const { error } = await supabase.from('users').update(updates).eq('id', user.id)
    // 화면 검사를 통과한 뒤 남이 같은 닉네임을 먼저 저장한 경우 — 인덱스가 잡는다(0079).
    if (isNicknameConflict(error)) return { error: NICKNAME_TAKEN_MESSAGE }
    // DB 오류 원문(제약 이름 · `protected_column`)은 화면에 내지 않는다
    if (error) return { error: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' }

    // 셸(헤더 이름·아바타)과 지금 화면을 함께 다시 그린다 — `refresh()`는 레이아웃부터 요쳓 하나(12-17 3단계)
    refresh()
    return { success: true }
}

/**
 * 전적 통계 공개 ↔ 비공개. **실패를 돌려준다**(12-24 — 그전에는 세션이 끊겼거나 DB가 거절해도 아무 말 없이 스위치만 돌아왔고,
 * 「클릭해서 보기」는 공개로 바뀌지 않았는데도 블러가 풀려 보였다).
 */
export async function toggleStatsHiddenAction(hidden: boolean): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: '로그인이 필요합니다.' }

    const { error } = await supabase.from('users').update({ stats_hidden: hidden }).eq('id', user.id)
    if (error) return { error: '공개 설정을 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.' }
    // 내 분석 화면(/profile/[userId])의 블러 모드 즉시 반영 — 지금 화면만(12-17 3단계)
    refresh()
    return { error: null }
}

export async function updatePasswordAction(
    _prevState: { error: string; success?: boolean } | null,
    formData: FormData
): Promise<{ error: string; success?: boolean } | null> {
    const supabase = await createClient()
    const {
        data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { error: '로그인이 필요합니다.' }

    // 노출 조건과 짝을 맞춘 가드 — 화면에서 폼을 뺐으면 액션도 거절해야 한다(0072).
    // 덤으로 비밀번호 없는 계정에 대한 무의미한 signInWithPassword 시도가 사라진다(시도 제한 소모도).
    if (!hasPasswordIdentity({ identities: user.identities, providers: user.app_metadata?.providers })) {
        return { error: '소셜 계정으로 로그인 중이라 비밀번호를 변경할 수 없습니다.' }
    }

    const currentPassword = formData.get('current_password') as string
    const newPassword = formData.get('new_password') as string
    const confirmPassword = formData.get('confirm_password') as string

    const weak = validatePassword(newPassword)
    if (weak) return { error: weak }
    if (newPassword !== confirmPassword) return { error: PASSWORD_MISMATCH_MESSAGE }

    const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email!,
        password: currentPassword,
    })
    if (signInError) return { error: '현재 비밀번호가 올바르지 않습니다.' }

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) return { error: mapAuthError(error.message) }

    // 비밀번호를 바꿨으면 다른 기기의 세션은 끊는다(12-01) — 지금 이 세션(위에서 다시 로그인한 것)만 남는다
    await supabase.auth.signOut({ scope: 'others' })
    // 끊은 기기의 휴대폰 알림 구독도 지운다 — 이 기기는 남긴다(0129)
    await clearOtherPushDevices(supabase, user.id, true).catch(() => undefined)

    return { error: '', success: true }
}

/**
 * 이메일 변경(11-30) — 이메일은 아이디·비밀번호 찾기 메일을 받는 주소다. 가입 때 확인하지 않으므로 오타를 스스로 고치는 문.
 * 즉시 바뀌지 않는다 — Supabase가 **새 주소로 확인 메일**을 보내고, 그 링크(`/auth/confirm?type=email_change`)를 눌러야 바뀐다.
 * 현재 비밀번호도 다시 받는다(열려 있는 기기에서 남이 주소를 바꾸지 못하게). 소셜 계정의 이메일은 그쪽 것이라 받지 않는다.
 * 확인이 끝나 auth.users.email이 바뀌면 public.users.email은 트리거가 따라 쓴다(0114).
 */
export async function changeEmailAction(newEmail: string, currentPassword: string): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) return { error: '로그인이 필요합니다.' }
    if (!hasPasswordIdentity({ identities: user.identities, providers: user.app_metadata?.providers })) {
        return { error: '소셜 계정의 이메일은 여기서 바꿀 수 없습니다.' }
    }

    const check = validateEmailChange(user.email, newEmail)
    if (!check.ok) return { error: check.error }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword })
    if (signInError) return { error: '현재 비밀번호가 올바르지 않습니다.' }

    const { error } = await supabase.auth.updateUser({ email: check.email })
    if (error) return { error: mapAuthError(error.message) }

    return { error: null }
}
