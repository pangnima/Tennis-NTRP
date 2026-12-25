'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { randomAvatarPath } from '@/lib/default-images'
import { ACCOUNT_DELETED_NOTICE, DELETED_ACCOUNT_MESSAGE, INVALID_CREDENTIALS_MESSAGE, isRateLimited, lookupFailureMessage, mapAuthError, OAUTH_ERROR_PARAM, RATE_LIMITED_MESSAGE } from '@/lib/auth/auth-error-messages'
import { unlinkKakaoUser } from '@/lib/auth/kakao-unlink'
import { clearLastOwnerLogos } from '@/lib/clubs/logo-cleanup'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { isEnabledSocialProvider, kakaoUserIdOf, PASSWORD_PROVIDER, socialAuthQueryParams } from '@/lib/auth/account-providers'
import { isSafeNext } from '@/lib/auth/safe-next'
import { parseProfileBasics, resolveRacketBrand, normalizeRacketModel } from '@/lib/profile/signup-fields'
import { checkIdentityFields } from '@/lib/profile/identity-fields'
import { NICKNAME_TAKEN_MESSAGE } from '@/lib/profile/nickname'
import { avatarFileError } from '@/lib/profile/avatar-limits'
import { uploadAvatar } from '@/lib/profile/avatar-upload'
import { EMAIL_TAKEN_MESSAGE, normalizeEmail } from '@/lib/auth/email'
import { PASSWORD_MISMATCH_MESSAGE, validatePassword, WEAK_PASSWORD_NOTICE } from '@/lib/auth/password-policy'
import { classifyLoginInput, LOGIN_ID_TAKEN_MESSAGE, LOGIN_WITH_EMAIL_MESSAGE, normalizeLoginId, validateLoginId } from '@/lib/auth/login-id'
import { lookupLoginEmail } from '@/lib/auth/server-lookup'
import { resolveInviteLanding } from '@/lib/matches/invite-landing'
import { resolveNotificationLanding } from '@/lib/notifications/open-landing'
import { clearPushDevice, forgetThisPushDevice } from '@/lib/notifications/push-device'
import { HOME_PATH, statsHref } from '@/lib/nav-items'

export async function loginAction(
    _prevState: { error: string } | null,
    formData: FormData
): Promise<{ error: string } | null> {
    // 로그인은 아이디만(0113). 이메일을 넣었으면 형식만 보고 바로잡는다(가입 여부는 말하지 않는다).
    // 아이디가 없어도 비밀번호 오류와 **같은 문구**를 준다 — 존재 여부를 화면에서 구분하지 않는다.
    const input = classifyLoginInput(formData.get('identifier') as string | null)
    if (input.kind === 'email') return { error: LOGIN_WITH_EMAIL_MESSAGE }
    if (input.kind === 'invalid') return { error: INVALID_CREDENTIALS_MESSAGE }

    const lookup = await lookupLoginEmail(input.loginId)
    // 시도 제한은 "없는 아이디"와 다른 답이다 — 뭉개면 사용자가 비밀번호를 의심한다
    if ('failure' in lookup) return { error: lookupFailureMessage(lookup) }
    const email = lookup.email
    if (!email) return { error: INVALID_CREDENTIALS_MESSAGE }

    const supabase = await createClient()

    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: formData.get('password') as string,
    })
    if (error) return { error: mapAuthError(error.message) }

    // 탈퇴(익명화)된 계정은 로그인 차단 — 세션을 즉시 종료한다.
    if (data.user) {
        const { data: profile } = await supabase
            .from('users')
            .select('deleted_at')
            .eq('id', data.user.id)
            .single()
        if (profile?.deleted_at) {
            await supabase.auth.signOut()
            return { error: DELETED_ACCOUNT_MESSAGE }
        }
    }

    // 로그인 전 가려던 내부 경로가 있으면 그곳으로 복귀 (초대 링크 등). 오픈 리다이렉트 방지.
    // 그 외에는 내 전적 > 개인 탭을 기본 진입점으로 한다.
    const next = formData.get('next') as string | null
    // Supabase 최소 길이 설정을 넘지 못하는 옛 비밀번호는 로그인은 되지만 weakPassword가 실려 온다(Week 60).
    // 강제하지 않고 착지 화면에서 한 줄 안내한다 — next가 있으면 가려던 곳이 우선이다(초대 링크 복귀).
    // 약한 비밀번호 안내는 통계 화면이 그린다 — 그때만 그리로 보내고, 평소 착지는 홈이다
    const fallback = !data.user ? '/login' : data.weakPassword ? `${statsHref(data.user.id)}?notice=${WEAK_PASSWORD_NOTICE}` : HOME_PATH
    // 가려던 곳이 초대 링크면 여기서 참가시키고 매칭 주소로, 휴대폰 알림 열기면 읽음 처리하고 그 목적지로 보낸다
    // (주소창에 라우트 핸들러 주소가 남지 않게 — `resolveInviteLanding`·`resolveNotificationLanding`)
    const dest = isSafeNext(next) && data.user
        ? (await resolveNotificationLanding(supabase, data.user.id, next)) ?? (await resolveInviteLanding(supabase, next))
        : fallback

    revalidatePath('/', 'layout')
    redirect(dest)
}

export async function signupAction(
    _prevState: { error: string } | null,
    formData: FormData
): Promise<{ error: string } | null> {
    const supabase = await createClient()
    const email = formData.get('email') as string
    const password = formData.get('password') as string
    const passwordConfirm = formData.get('password_confirm') as string | null

    // 비밀번호 규칙(Week 60) — 그전까지 가입에는 서버 검사가 없었다(클라 minLength와 Supabase 기본 6뿐).
    // 최종 방어선은 Supabase의 최소 길이 설정이고 문자 종류는 앱이 쥔다(`password-policy.ts` 머리말).
    const weak = validatePassword(password)
    if (weak) return { error: weak }

    // 비밀번호 확인 일치 검증 (클라이언트 검증의 서버 측 방어선)
    if (passwordConfirm !== null && password !== passwordConfirm) {
        return { error: PASSWORD_MISMATCH_MESSAGE }
    }

    // 개인정보 수집·이용 동의 — 폼의 required는 브라우저가 지키는 것이라 서버에서 한 번 더 본다.
    if (formData.get('agree_privacy') !== 'true') {
        return { error: '개인정보 수집·이용에 동의해 주세요.' }
    }

    // 테니스 정보 검증 — handle_new_user 트리거는 auth.users INSERT와 같은 트랜잭션이라
    // 캐스팅/CHECK 실패 시 가입 전체가 불투명한 에러로 롤백된다. 반드시 signUp 호출 전에 걸러낸다.
    const basics = parseProfileBasics(formData)
    if (!basics.ok) return { error: basics.error }
    const { gender, dominantHand, ntrp, tennisStartDate } = basics.values
    const racketBrand = resolveRacketBrand(
        formData.get('racket_choice') as string | null,
        formData.get('racket_other') as string | null
    )

    // 이름·닉네임·휴대폰 — 같은 이유로 signUp 전에 본다. 0079가 셋 모두에 DB 제약을 걸었으므로
    // 여기서 놓치면 트리거가 CHECK에 걸려 가입이 통째로 롤백된다(사용자에겐 불투명한 에러만 보인다).
    const identity = checkIdentityFields({
        name: formData.get('name'),
        nickname: formData.get('nickname'),
        phone: formData.get('phone'),
    })
    if (!identity.ok) return { error: identity.error }

    // 프로필 사진 크기·MIME(F-15) — 필드가 브라우저에서 줄여 보내므로 정상 경로는 여기 걸리지 않는다.
    // signUp 전에 보는 이유는 계정이 만들어진 뒤 사진만 거절하면 "가입은 됐는데 실패"가 되기 때문이다.
    const avatar = formData.get('avatar') as File | null
    if (avatar && avatar.size > 0) {
        const avatarError = avatarFileError(avatar, 'upload')
        if (avatarError) return { error: avatarError }
    }

    // 닉네임 유일성의 권위는 users_nickname_unique_idx(0079)지만, 인덱스에서 걸리면 트리거 롤백이라
    // 메시지가 불투명하다. 그래서 여기서 한 번 더 묻는다 — 화면 검사와 같은 RPC(0080)를 본다.
    const { data: nicknameTaken, error: nicknameError } = await supabase.rpc('is_nickname_taken', {
        p_nickname: identity.values.nickname,
    })
    if (isRateLimited(nicknameError)) return { error: RATE_LIMITED_MESSAGE }
    if (nicknameTaken) return { error: NICKNAME_TAKEN_MESSAGE }

    // 아이디(0085) — 같은 3중 구조(화면 debounce / 여기 / 부분 유니크 인덱스). 트리거 안에서 CHECK·유니크에
    // 걸리면 가입 전체가 'Database error saving new user'로 롤백되므로 signUp 전에 걸러야 한다.
    const loginId = normalizeLoginId(formData.get('login_id') as string | null)
    const loginIdError = validateLoginId(loginId)
    if (loginIdError) return { error: loginIdError }
    const { data: loginIdTaken, error: loginIdRpcError } = await supabase.rpc('is_login_id_taken', { p_login_id: loginId })
    if (isRateLimited(loginIdRpcError)) return { error: RATE_LIMITED_MESSAGE }
    if (loginIdTaken) return { error: LOGIN_ID_TAKEN_MESSAGE }

    // 이메일도 같은 방식으로 먼저 본다(0081). 지금은 signUp이 'User already registered'를 주지만,
    // **이메일 확인을 켜는 순간 Supabase가 열거 방지로 성공을 가장해** 그 메시지가 사라진다.
    // 화면 검사와 같은 RPC를 여기서도 보면 그 전환에 흔들리지 않는다.
    const { data: emailTaken, error: emailRpcError } = await supabase.rpc('is_email_taken', {
        p_email: normalizeEmail(email),
    })
    if (isRateLimited(emailRpcError)) return { error: RATE_LIMITED_MESSAGE }
    if (emailTaken) return { error: EMAIL_TAKEN_MESSAGE }

    // options.data는 Supabase Auth metadata로 전달되며,
    // handle_new_user DB 트리거가 이 값을 읽어 public.users row를 자동 생성함.
    const { data, error } = await supabase.auth.signUp({
        email: normalizeEmail(email),
        password,
        options: {
            data: {
                login_id: loginId,
                name: identity.values.name,
                nickname: identity.values.nickname,
                phone: identity.values.phone,
                gender,
                dominant_hand: dominantHand,
                tennis_start_date: tennisStartDate,
                ntrp,
                racket_brand: racketBrand ?? '',
                racket_model: normalizeRacketModel(formData.get('racket_model') as string | null) ?? '',
            },
        },
    })
    if (error) return { error: mapAuthError(error.message) }

    // 프로필 사진 (선택) — 업로드가 없으면 폼에서 선택한 기본 아바타(없으면 랜덤)를 배정
    const defaultAvatar = formData.get('default_avatar') as string | null
    if (data.user) {
        let profileImage = defaultAvatar || randomAvatarPath()
        if (avatar && avatar.size > 0) {
            // 가입은 이미 끝났다 — 올리지 못하면 기본 이미지로 둔다
            profileImage = (await uploadAvatar(supabase, data.user.id, avatar)) ?? profileImage
        }
        await supabase
            .from('users')
            .update({ profile_image: profileImage })
            .eq('id', data.user.id)
    }

    // 착지는 홈.
    // 가입 전 가려던 내부 경로가 있으면 그곳으로(0108 — 초대 링크로 와서 가입한 사람이 그 매칭에 바로 참가하게).
    // 로그인의 `next`와 같은 규칙이다(오픈 리다이렉트 방지: 내부 경로만).
    const next = formData.get('next')
    const dest = typeof next === 'string' && isSafeNext(next) && data.user ? await resolveInviteLanding(supabase, next) : HOME_PATH
    revalidatePath('/', 'layout')
    redirect(data.user ? dest : '/login')
}

export async function logoutAction() {
    const supabase = await createClient()
    // 이 기기의 휴대폰 알림 구독도 지운다(방침 4조) — 세션이 있어야 RPC가 통하므로 로그아웃 앞에
    const { data: { user } } = await supabase.auth.getUser()
    if (user) await forgetThisPushDevice(supabase, user.id).catch(() => undefined)
    // 이 기기만 — `signOut()`의 기본값은 모든 기기(global)라, 휴대폰에서 로그아웃하면 PC까지 끊겼다(12-01)
    await supabase.auth.signOut({ scope: 'local' })
    revalidatePath('/', 'layout')
    // 착지는 랜딩(12-10) — 첫 화면에 로그인 타일이 있다. `/login`은 「로그인해야 갈 곳」이 있을 때(`next`·알림 문구)의 문이다
    redirect('/')
}

const AVATAR_EXTENSIONS = ['png', 'jpg', 'webp'] as const

/**
 * 회원 탈퇴(0115) — RPC `delete_my_account` 하나가 한 트랜잭션으로 한다: 내가 연 매칭 정리(스코어 없으면 삭제 · 있으면 모집 마감)
 * → 참가만 한 예정 매칭에서 나가기 → `users` 익명화(경기 기록은 '탈퇴한 회원'으로 남는다) → **로그인 계정(auth) 삭제**.
 * 로그인 계정까지 지우므로 같은 이메일·같은 소셜 계정으로 다시 가입할 수 있다(새 계정 — 기록은 이어지지 않는다).
 *
 * 비밀번호 계정은 현재 비밀번호를 다시 받는다(되돌릴 수 없는 일 — 열려 있는 기기에서 남이 누르지 못하게).
 * 판정은 identity에 `email`이 **있는가**다 — 신호가 비면 true가 되는 `hasPasswordIdentity`를 쓰면 소셜 계정이 탈퇴하지 못한다.
 */
export async function deleteAccountAction(currentPassword?: string): Promise<{ error: string } | null> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: '로그인이 필요합니다.' }

    const needsPassword = (user.identities ?? []).some((i) => i.provider === PASSWORD_PROVIDER)
    if (needsPassword) {
        if (!currentPassword || !user.email) return { error: '현재 비밀번호를 입력해 주세요.' }
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword })
        if (signInError) return { error: '현재 비밀번호가 올바르지 않습니다.' }
    }

    // 올린 프로필 사진 — 로그인 계정이 지워진 뒤에는 토큰이 통할지 알 수 없어 RPC 앞에 둔다. 실패해도 탈퇴는 계속한다
    await supabase.storage.from('avatars').remove(AVATAR_EXTENSIONS.map((ext) => `${user.id}/avatar.${ext}`))
    // 나 혼자 남은 클럽은 탈퇴와 함께 닫힌다 — 그 로고 파일도 같은 까닭으로 RPC 앞에서 치운다(0159)
    if (CLUBS_OPEN) await clearLastOwnerLogos(supabase, user.id).catch(() => undefined)

    // 카카오 회원번호는 로그인 계정이 지워지기 전에 읽어 둔다(identity가 함께 지워진다)
    const kakaoUserId = kakaoUserIdOf(user.identities)

    const { error } = await supabase.rpc('delete_my_account')
    // DB 오류 원문(`protected_column` 등)은 화면에 내지 않는다
    if (error) return { error: '탈퇴를 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.' }

    // 카카오 연결 해제 — **탈퇴가 끝난 뒤에** 부른다(탈퇴가 실패했는데 연결만 끊기지 않게). 키가 없거나 실패해도 탈퇴는 끝난 것이다
    if (kakaoUserId) await unlinkKakaoUser(kakaoUserId)

    // 서버의 세션은 이미 지워졌다 — 이 기기의 쿠키만 치운다(구독은 RPC가 지웠다, 0129)
    await clearPushDevice()
    await supabase.auth.signOut({ scope: 'local' })
    revalidatePath('/', 'layout')
    redirect(`/login?notice=${ACCOUNT_DELETED_NOTICE}`)
}

/**
 * 소셜 로그인 시작 — provider 동의 화면 URL로 보낸다.
 *
 * 흐름은 세 주소를 지난다(docs/social-login.md §1):
 *   우리 앱 → provider 동의 화면 → **Supabase**(`.../auth/v1/callback`) → **우리 앱**(`/auth/callback`)
 * 그래서 provider 콘솔에 등록할 리디렉션 URI는 Supabase 주소이고, 여기서 넘기는 `redirectTo`는
 * 우리 앱 주소다. 둘을 헷갈리면 `redirect_uri_mismatch`가 난다.
 *
 * Server Action인 이유는 이 레포의 "쓰기는 Server Action으로만" 규칙 때문이고, 덕분에
 * `SocialLoginButtons`를 서버 컴포넌트인 채로 둘 수 있다.
 */
export async function signInWithOAuthAction(formData: FormData): Promise<void> {
    const provider = formData.get('provider')
    // 버튼을 내보이는 provider만 받는다(목록의 `enabled` — `lib/auth/account-providers.ts`). 꺼 둔 카카오를 손으로 보낸 요청은 거절
    if (!isEnabledSocialProvider(provider)) redirect('/login')

    const rawNext = formData.get('next')
    const next = typeof rawNext === 'string' && isSafeNext(rawNext) ? rawNext : null

    // redirectTo 베이스 — requestPasswordResetAction과 같은 관용구
    const headerStore = await headers()
    const origin =
        process.env.NEXT_PUBLIC_SITE_URL ||
        headerStore.get('origin') ||
        `https://${headerStore.get('host')}`

    const supabase = await createClient()
    const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
            redirectTo: `${origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ''}`,
            // 카카오는 이메일 동의항목이 없어 scope를 갈아 끼운다(KOE205) — 구글은 undefined라 기본값 그대로
            queryParams: socialAuthQueryParams(provider),
        },
    })
    // ⚠ redirect()는 예외를 던진다 — try/catch 안에 두면 안 된다
    if (error || !data.url) redirect(`/login?error=${OAUTH_ERROR_PARAM}`)

    redirect(data.url)
}
