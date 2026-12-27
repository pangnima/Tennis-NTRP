'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/supabase/server'
import { PASSWORD_PROVIDER } from '@/lib/auth/account-providers'
import { isSafeNext } from '@/lib/auth/safe-next'
import { resolveInviteLanding } from '@/lib/matches/invite-landing'
import { HOME_PATH } from '@/lib/nav-items'
import { normalizeRacketModel, parseProfileBasics, resolveRacketBrand } from '@/lib/profile/signup-fields'
import { checkIdentityFields, isNicknameConflict } from '@/lib/profile/identity-fields'
import { NICKNAME_TAKEN_MESSAGE } from '@/lib/profile/nickname'
import { resolveProfileImage } from '@/lib/profile/avatar-upload'

export type OnboardingActionState = { error: string } | null

/**
 * 가입 2단계 — 프로필 · 테니스 정보 1회 입력. **비어 있을 때만** 채운다.
 * 소셜 가입자와 아이디 가입자가 같은 길이다(12-27 — 아이디 가입은 1단계 `signupAction`이 계정만 만든다).
 *
 * `updateProfileAction`을 열지 않는 이유: 그쪽은 "가입 시 1회 입력, 변경 불가" 정책으로
 * 이름·성별·주력손·시작일·NTRP를 update에서 빼고 있고, 그 정책은 그대로 지켜야 한다.
 * 여기서 바꾸는 것은 "변경 불가"를 **"입력 후 변경 불가"**로 읽는 것뿐이다 — 이미 값이 있는
 * 기존 회원은 아래 가드에 걸려 여전히 잠긴다.
 *
 * 이름 · 닉네임 · 휴대폰의 검증은 내 정보 수정과 **같은 것**(`checkIdentityFields`)을 본다 — 경로마다 따로 검사하면
 * 한쪽만 규칙이 느슨해진다(0079).
 */
export async function completeProfileAction(
    _prevState: OnboardingActionState,
    formData: FormData
): Promise<OnboardingActionState> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: '로그인이 필요합니다.' }

    // 이미 채운 사람은 여기로 오지 않는다 — 직접 POST하는 경로를 막는 가드다.
    const { data: current } = await supabase
        .from('users')
        .select('ntrp')
        .eq('id', user.id)
        .single()
    if (current?.ntrp != null) return { error: '이미 입력된 정보입니다.' }

    // 개인정보 수집·이용 동의 — 폼의 required는 브라우저가 지키는 것이라 서버에서 한 번 더 본다.
    // **아이디 가입자는 1단계에서 이미 동의했다**(12-27) — `signupAction`은 동의 없이는 계정을 만들지 않는다. 그래서 이 화면은
    // 체크를 다시 그리지 않고, 여기서도 다시 묻지 않는다(`app_metadata.provider`는 서버가 적는 값이라 회원이 바꿀 수 없다).
    // 소셜 가입자는 동의하는 곳이 이 화면뿐이다.
    const consentedAtSignup = user.app_metadata?.provider === PASSWORD_PROVIDER
    if (!consentedAtSignup && formData.get('agree_privacy') !== 'true') {
        return { error: '개인정보 수집·이용에 동의해 주세요.' }
    }

    // 테니스 정보 검증(`parseProfileBasics`)
    const basics = parseProfileBasics(formData)
    if (!basics.ok) return { error: basics.error }
    const { gender, dominantHand, ntrp, tennisStartDate } = basics.values

    // 이름·닉네임도 함께 받는다 — 둘 다 트리거가 provider 값에서 만든 임시값이다(0084).
    // `name`을 넘기면 `validateName`(1~20자·숫자 금지)이 따라온다 — 가입 폼과 같은 검증이다.
    const identity = checkIdentityFields({
        name: formData.get('name'),
        nickname: formData.get('nickname'),
        phone: formData.get('phone'),
    })
    if (!identity.ok) return { error: identity.error }

    // 프로필 사진 — 손대지 않았으면 provider 사진을 그대로 둔다(updateProfileAction과 같은 순서).
    const photo = await resolveProfileImage(supabase, user.id, formData)
    if (photo.error) return { error: photo.error }
    const profileImage = photo.image

    const { error } = await supabase
        .from('users')
        .update({
            name: identity.values.name,
            nickname: identity.values.nickname,
            ...(profileImage ? { profile_image: profileImage } : {}),
            phone: identity.values.phone || null,
            gender,
            dominant_hand: dominantHand,
            ntrp: Number(ntrp),
            tennis_start_date: tennisStartDate,
            racket_brand: resolveRacketBrand(
                formData.get('racket_choice') as string | null,
                formData.get('racket_other') as string | null
            ),
            racket_model: normalizeRacketModel(formData.get('racket_model') as string | null),
        })
        .eq('id', user.id)
    // 화면 검사를 통과한 뒤 남이 같은 닉네임을 먼저 저장한 경우 — 인덱스가 잡는다(0079).
    if (isNicknameConflict(error)) return { error: NICKNAME_TAKEN_MESSAGE }
    if (error) return { error: error.message }

    const rawNext = formData.get('next')
    const next = typeof rawNext === 'string' && isSafeNext(rawNext) ? rawNext : null

    // 게이트가 (main) 레이아웃에 있으므로 레이아웃 캐시를 비워야 방금 채운 값이 보인다
    revalidatePath('/', 'layout')
    // 착지는 홈 — 완료 신호가 없어 사용자가 「회원가입 안됨」으로 인지했다(U-6).
    // 초대 링크로 와서 가입한 사람은 프로필을 채운 지금 참가시킨다(`resolveInviteLanding`)
    redirect(next ? await resolveInviteLanding(supabase, next) : HOME_PATH)
}
