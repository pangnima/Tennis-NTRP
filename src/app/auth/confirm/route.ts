// 계정 메일 링크의 진입점 — 메일 템플릿이 `token_hash & type`으로 이 핸들러를 부르면 verifyOtp로 검증한다.
//   recovery     비밀번호 재설정(= 아이디 확인 메일 — 링크는 하나다) → `/reset-password`(전체 아이디 + 새 비밀번호)
//   email_change 이메일 변경 확인(새 주소로 간 메일) → `/profile/settings`(바뀐 주소가 보인다)
//
// 받는 종류는 이 둘뿐이다(11-30, `parseConfirmType`) — 보내지 않는 메일(가입 확인·매직 링크)의 type은 거절한다.
// 목적지는 종류가 정한다(`CONFIRM_DESTINATION`) — `next`를 받지 않는다(메일 링크의 쿼리는 누구나 고쳐 쓸 수 있다).
import { type NextRequest } from 'next/server'

import { DELETED_ERROR_PARAM, RESET_EXPIRED_ERROR_PARAM } from '@/lib/auth/auth-error-messages'
import { CONFIRM_DESTINATION, parseConfirmType } from '@/lib/auth/recovery-session'
import { redirectTo } from '@/lib/auth/route-redirect'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const tokenHash = searchParams.get('token_hash')
    const type = parseConfirmType(searchParams.get('type'))
    // 토큰 누락/만료/재사용 — 말없이 로그인으로 보내지 않고 비밀번호 찾기에서 이유를 말한다(Week 61)
    const expired = () => redirectTo(request, `/forgot-password?error=${RESET_EXPIRED_ERROR_PARAM}`)

    if (!tokenHash || !type) return expired()

    const supabase = await createClient()
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (error || !data.user) return expired()

    // 탈퇴 차단 — 로그인·소셜 콜백과 같은 집합을 본다(운영자가 대시보드에서 보낸 링크도 이 길로 온다)
    const { data: profile } = await supabase.from('users').select('deleted_at').eq('id', data.user.id).single()
    if (profile?.deleted_at) {
        await supabase.auth.signOut()
        return redirectTo(request, `/login?error=${DELETED_ERROR_PARAM}`)
    }

    return redirectTo(request, CONFIRM_DESTINATION[type])
}
