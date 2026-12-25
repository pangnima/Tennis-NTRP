// 소셜 로그인의 착지점 — provider 동의 → Supabase(`/auth/v1/callback`) → **여기**.
//
// 기존 `/auth/confirm`과 따로 두는 이유는 계약이 다르기 때문이다. 그쪽은 비밀번호 재설정 메일의
// `token_hash & type`을 `verifyOtp`로 검증하고, 이쪽은 OAuth의 `code`를 세션으로 교환한다.
// 파라미터도 호출 API도 겹치지 않아 한 핸들러에 합치면 분기만 늘어난다.
import { type NextRequest } from 'next/server'

import { createClient } from '@/lib/supabase/server'
import { isSafeNext } from '@/lib/auth/safe-next'
import { isSocialOnPasswordAccount } from '@/lib/auth/account-providers'
import { DELETED_ERROR_PARAM, ID_ACCOUNT_ERROR_PARAM, OAUTH_ERROR_PARAM } from '@/lib/auth/auth-error-messages'
import { redirectTo } from '@/lib/auth/route-redirect'
import { HOME_PATH } from '@/lib/nav-items'
import { secureAvatarUrl } from '@/lib/profile/avatar-url'
import { needsProfileOnboarding, PROFILE_ONBOARDING_PATH } from '@/lib/profile/onboarding-gate'

/** provider 동의 화면에서 사용자가 취소했을 때 돌아오는 값 — 실패가 아니라 본인의 선택이다 */
const CANCELLED = 'access_denied'

export async function GET(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const code = searchParams.get('code')
    const rawNext = searchParams.get('next')
    const next = isSafeNext(rawNext) ? rawNext : null

    // 로그인 화면으로 되돌린다 — 가려던 곳(`next`)은 들고 간다(초대 링크로 와서 한 번 실패해도 초대가 끊기지 않게).
    // reason이 없으면 배너를 그리지 않는다.
    const back = (reason?: string) => {
        const query = new URLSearchParams()
        if (reason) query.set('error', reason)
        if (next) query.set('next', next)
        const qs = query.toString()
        return redirectTo(request, qs ? `/login?${qs}` : '/login')
    }

    // 동의 화면에서 취소한 것은 오류로 알리지 않는다(12-01 — 전에는 「소셜 로그인에 실패했습니다」가 떴다)
    if (!code) return back(searchParams.get('error') === CANCELLED ? undefined : OAUTH_ERROR_PARAM)

    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) return back(OAUTH_ERROR_PARAM)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return back(OAUTH_ERROR_PARAM)

    // 아이디 계정에 붙은 소셜 로그인은 거절한다(12-11, 오너 결정 — 가입 이메일 확인 대신). 남의 이메일로 아이디 가입을
    // 해 두면 그 이메일 주인의 구글 로그인이 그 계정에 자동으로 합쳐진다 — 주인을 남이 만든 계정 안으로 들이지 않는다.
    // 매번 거절한다(처음 붙는 순간만이 아니다 — 한 번 붙은 identity는 남아 있다). 이유는 `isSocialOnPasswordAccount`
    if (isSocialOnPasswordAccount({ identities: user.identities, providers: user.app_metadata?.providers })) {
        // 이 브라우저의 세션만 — 기본값(global)은 그 계정의 **모든 기기**를 끊는다: 거절 안내만 하려다 PC에서 쓰던 본인까지 로그아웃시켰다(12-24)
        await supabase.auth.signOut({ scope: 'local' })
        return back(ID_ACCOUNT_ERROR_PARAM)
    }

    // 탈퇴 차단 — 0115부터 탈퇴는 로그인 계정까지 지우므로 평소에는 걸리지 않는다. 그 전에 탈퇴한 계정과,
    // 로그인 계정 삭제가 빠진 행을 위한 안전망이다. 이 검사가 없으면 익명화된 '탈퇴한 회원'이 그대로 로그인된다.
    const { data: profile } = await supabase
        .from('users')
        .select('deleted_at, ntrp, profile_image')
        .eq('id', user.id)
        .single()

    if (profile?.deleted_at) {
        await supabase.auth.signOut()
        return back(DELETED_ERROR_PARAM)
    }

    // 카카오는 사진 주소를 http로 준다(12-25 실측) — https 화면에서 섞인 콘텐츠가 되지 않게 한 번만 바꿔 둔다. 실패해도 로그인은 계속한다
    const securedAvatar = secureAvatarUrl(profile?.profile_image)
    if (securedAvatar) await supabase.from('users').update({ profile_image: securedAvatar }).eq('id', user.id)

    // 테니스 정보가 비어 있으면 완성 화면으로. 게이트는 (main) 레이아웃에도 있지만,
    // 여기서 한 번 더 보내면 첫 진입에 화면이 한 번 덜 깜빡인다. 판정은 게이트와 같은 술어 하나(`needsProfileOnboarding`) —
    // 프로필 행을 못 읽었으면(null) 완성 화면으로 보내지 않는다: 그 화면도 같은 술어라 곧장 `next`·홈으로 되돌려 보냈다(한 번 덜 튄다)
    const dest = needsProfileOnboarding(profile)
        ? `${PROFILE_ONBOARDING_PATH}${next ? `?next=${encodeURIComponent(next)}` : ''}`
        : (next ?? HOME_PATH)

    return redirectTo(request, dest)
}
