import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { claimInvitedGuest, forgetGuestClaim } from '@/lib/matches/claim'
import { GUEST_CLAIMED_NOTICE } from '@/lib/matches/invite'
import type { Database } from '@/types/supabase'

/** 초대 링크 착지 주소 — `/matches/join/<token>` */
const INVITE_LANDING = /^\/matches\/join\/([0-9A-Za-z]{8,64})$/

/**
 * 로그인·가입·프로필 완성 직후의 착지 주소(0108). 가려던 곳이 **초대 링크**면 그 자리에서 참가시키고 매칭 주소를 돌려준다.
 *
 * 그 앞에 한 걸음이 더 있다(0130): 이 기기에서 **비회원으로 등록**한 사람이면 그 자리를 내 계정으로 승계한다
 * (`claim_match_guest`). 승계는 자리 수를 바꾸지 않아 정원이 찬 매칭에서도 되고, 그 매칭의 대진·스코어가 내 전적으로
 * 이어진다. 승계한 뒤의 `join_match`는 이미 참가자라 조용히 통과한다(새 자리를 잡지 않는다).
 *
 * 서버 액션의 `redirect()`는 클라이언트 내비게이션이다 — 라우트 핸들러 주소(`/matches/join/<token>`)로 보내면 핸들러의 307을
 * 따라가 화면은 매칭 상세인데 **주소창에는 초대 주소가 남는다**. 그 상태로 화면을 새로 그리면 참가를 다시 시도한다
 * (나가거나 내보내진 뒤에도). 그래서 액션이 직접 참가시키고 진짜 주소로 보낸다. 링크를 직접 연 경우는 핸들러가 맡는다.
 */
export async function resolveInviteLanding(supabase: SupabaseClient<Database>, next: string): Promise<string> {
    const token = INVITE_LANDING.exec(next)?.[1]
    if (!token) return next
    const claim = await claimInvitedGuest(supabase, token)
    if (claim?.status === 'claimed') await forgetGuestClaim(token)

    const { data, error } = await supabase.rpc('join_match', { p_token: token })
    const matchId = (data as { matchId?: string } | null)?.matchId
    if (error || !matchId) return '/matches?error=invite'
    // 승계는 끝났다는 것을 매칭 화면이 한 줄로 알린다 — 명단에서 내 이름이 바뀐 이유가 보이게
    return claim?.status === 'claimed' ? `/matches/${matchId}?notice=${GUEST_CLAIMED_NOTICE}` : `/matches/${matchId}`
}
