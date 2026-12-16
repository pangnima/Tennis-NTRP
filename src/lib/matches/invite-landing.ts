import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { claimInvitedGuest, forgetGuestClaim, guestNameFromLink } from '@/lib/matches/claim'
import { parseInviteLanding } from '@/lib/matches/guest-link'
import { inviteBlockedPath, invitedMatchPath } from '@/lib/matches/invite'
import type { Database } from '@/types/supabase'

/**
 * 로그인·가입·프로필 완성 직후의 착지 주소(0108). 가려던 곳이 **초대 링크**면 그 자리에서 참가시키고 매칭 주소를 돌려준다.
 *
 * 그 앞에 한 걸음이 더 있다(0130): 이 기기에서 **비회원으로 등록**한 사람이면 그 자리를 내 계정으로 승계한다
 * (`claim_match_guest`). 승계는 자리 수를 바꾸지 않아 정원이 찬 매칭에서도 되고, 그 매칭의 대진·스코어가 내 전적으로
 * 이어진다. 승계한 뒤의 `join_match`는 이미 참가자라 조용히 통과한다(새 자리를 잡지 않는다).
 * `next`가 **전용 링크**(`…?g=<꼬리표>`)면 그 이름이 열쇠로 함께 간다 — 초대 화면의 [가입]·[로그인] 링크가 고른 이름을
 * 이렇게 싣고 오므로, 가입하러 다른 브라우저로 나가 쿠키가 없어도(카카오톡 안 브라우저 → 바깥 브라우저) 자리가 따라온다.
 *
 * 서버 액션의 `redirect()`는 클라이언트 내비게이션이다 — 라우트 핸들러 주소(`/matches/join/<token>`)로 보내면 핸들러의 307을
 * 따라가 화면은 매칭 상세인데 **주소창에는 초대 주소가 남는다**. 그 상태로 화면을 새로 그리면 참가를 다시 시도한다
 * (나가거나 내보내진 뒤에도). 그래서 액션이 직접 참가시키고 진짜 주소로 보낸다. 링크를 직접 연 경우는 핸들러가 맡는다.
 */
export async function resolveInviteLanding(supabase: SupabaseClient<Database>, next: string): Promise<string> {
    const landing = parseInviteLanding(next)
    if (!landing) return next
    const { token } = landing
    return joinByInvite(supabase, token, await guestNameFromLink(supabase, token, landing.ref))
}

/**
 * **로그인 회원의 초대 링크 착지 하나**(12-16) — 링크를 직접 연 착지 라우트와 로그인·가입 직후의 착지가 같이 쓴다.
 * 승계(아는 열쇠가 있으면) → `join_match` → 매칭 주소. 참가하지 못하면(확정·모집 마감·정원·잠깐의 실패) 초대 화면의
 * **회원 보기**(`?join=blocked`)로 보낸다 — 까닭을 한 줄로 말하고, 명단에 내 비회원 이름이 있으면 거기서 바로 가져온다.
 * 예전에는 로그인 직후의 착지만 `/matches?error=invite` 한 줄로 떨어져, 같은 실패가 길마다 다른 화면이었다.
 */
export async function joinByInvite(supabase: SupabaseClient<Database>, token: string, linkName: string | null): Promise<string> {
    const claim = await claimInvitedGuest(supabase, token, linkName)
    if (claim?.status === 'claimed') await forgetGuestClaim(token)

    const { data, error } = await supabase.rpc('join_match', { p_token: token })
    const matchId = (data as { matchId?: string } | null)?.matchId
    if (error || !matchId) return inviteBlockedPath(token)
    // 승계는 끝났다는 것을 매칭 화면이 한 줄로 알린다 — 명단에서 내 이름이 바뀐 이유가 보이게
    return invitedMatchPath(matchId, claim?.status === 'claimed')
}
