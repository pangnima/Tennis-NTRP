import { NextResponse, type NextRequest } from 'next/server'

import { guestNameFromLink } from '@/lib/matches/claim'
import { GUEST_LINK_PARAM } from '@/lib/matches/guest-link'
import { inviteCookieOptions, inviteMeCookie } from '@/lib/matches/invite'
import { joinByInvite } from '@/lib/matches/invite-landing'
import { needsProfileOnboarding, PROFILE_ONBOARDING_PATH } from '@/lib/profile/onboarding-gate'
import { fetchViewerProfile } from '@/lib/queries/users'
import { createClient } from '@/lib/supabase/server'

/**
 * 초대 링크 착지 — 토큰이 맞으면 그 자리에서 참가시키고 매칭으로 보낸다(링크는 호스트만 건넬 수 있어 신청·비밀번호 없이 들어온다).
 * **비로그인이면 초대 화면(`/invite/<token>`)으로 보낸다**(0108) — 매칭 요약을 보여 주고 [회원으로 참가]/[비회원으로 참가]를 고르게 한다.
 * 로그인·가입을 마치면 이 주소로 돌아와(`next`) 바로 참가자가 된다. 미들웨어는 이 경로를 보호 라우트에서 뺀다.
 * **이 기기에서 비회원으로 등록했다면 그 자리를 내 계정으로 승계한다**(0130, `claim_match_guest`) — 정원이 찬 매칭에서도
 * 새 자리를 잡지 않고 그 자리가 그대로 회원 자리가 된다.
 * **전용 링크(`?g=<꼬리표>`)** — 호스트가 비회원 한 사람에게 건넨 링크(12-15, `guest-link.ts`). 그 이름을 미리 골라 준다:
 * 비로그인이면 초대 화면이 「OO님으로 보고 있습니다」에서 시작하고(이름을 누른 것과 같은 쿠키), 로그인한 회원이면 그 자리를 바로 승계한다.
 * 꼬리표가 틀리거나 그 이름이 명단에 없으면 공용 링크와 같다.
 * 실패(잘못된 토큰·확정된 매칭·모집 마감 — 0101·정원)는 **초대 화면의 회원 보기로 돌려보낸다**(12-16 `?join=blocked` — 까닭 한 줄,
 * 명단에 내 비회원 이름이 있으면 거기서 바로 가져온다).
 * 없는 토큰·끝난 지 오래된 링크는 초대 화면이 「초대 링크를 열 수 없습니다」와 갈 곳 둘(매칭 리스트·홈)을 보여 준다 —
 * 예전에는 `/matches?error=invite` 한 줄로 떨어져 무슨 링크였는지 알 수 없었다.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const linkName = await guestNameFromLink(supabase, token, request.nextUrl.searchParams.get(GUEST_LINK_PARAM))
    if (!user) {
        const response = NextResponse.redirect(new URL(`/invite/${encodeURIComponent(token)}`, request.url))
        if (linkName) response.cookies.set(inviteMeCookie(token), linkName, inviteCookieOptions())
        return response
    }

    // 프로필을 아직 채우지 않은 계정(가입 2단계 전)은 먼저 완성 화면으로(12-27) — 임시 이름 · 빈 NTRP로 명단에 오르지 않게.
    // 마치면 이 주소(전용 링크의 꼬리표 포함)로 돌아와 그때 참가한다 — 클럽 · 친구 초대 링크와 같은 순서다
    if (needsProfileOnboarding(await fetchViewerProfile(user.id))) {
        const back = `${request.nextUrl.pathname}${request.nextUrl.search}`
        return NextResponse.redirect(new URL(`${PROFILE_ONBOARDING_PATH}?next=${encodeURIComponent(back)}`, request.url))
    }

    // 승계 → 참가 → 매칭 주소, 막히면 초대 화면의 회원 보기 — 로그인·가입 직후의 착지와 같은 함수다(12-16)
    return NextResponse.redirect(new URL(await joinByInvite(supabase, token, linkName), request.url))
}
