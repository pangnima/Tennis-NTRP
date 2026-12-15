import 'server-only'

import { cookies } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'

import { recomputePersonalNtrpFor } from '@/lib/games/recompute'
import { inviteGuestCookie, inviteMeCookie, isGuestKey } from '@/lib/matches/invite'
import type { Database } from '@/types/supabase'

/** DB `claim_match_guest`(0130)가 돌려주는 상태 — 오류가 아니라 값으로 온다(승계는 덤이라 로그인을 깨뜨리면 안 된다) */
export type GuestClaim =
    | { status: 'claimed'; matchId: string; guestName: string }
    | { status: 'already_member' | 'not_found'; matchId?: string }

/**
 * 이 기기가 등록한 비회원(0109 쿠키)을 **회원 계정으로 승계**한다(0130) — 가입·로그인을 마친 직후에 부른다.
 *
 * 자리 수가 그대로라 정원이 찬 매칭에서도 된다. 그 매칭 게임의 그 이름 비회원 선수가 내 계정으로 이어지므로
 * 전적·통계가 그때부터 내 것이 된다. 승계가 안 되면(쿠키 없음·이미 남이 가져감·아직 DB에 없음) null·상태를 주고,
 * 참가는 지금처럼 `join_match`가 이어받는다 — 승계 실패로 로그인이 막히지 않는다.
 */
export async function claimInvitedGuest(supabase: SupabaseClient<Database>, token: string): Promise<GuestClaim | null> {
    const store = await cookies()
    const guestId = store.get(inviteGuestCookie(token))?.value
    if (!isGuestKey(guestId)) return null

    const { data, error } = await supabase.rpc('claim_match_guest', { p_token: token, p_guest_id: guestId })
    if (error) return null

    const raw = (data ?? {}) as { status?: string; matchId?: string; guestName?: string; memberIds?: string[] }
    if (raw.status === 'claimed') {
        // 참가 회원 전원의 레이팅 캐시를 다시 계산한다 — 그 게임들의 선수 스냅샷이 비회원에서 회원으로 바뀌었다
        await recomputePersonalNtrpFor(raw.memberIds ?? [])
        return { status: 'claimed', matchId: raw.matchId ?? '', guestName: raw.guestName ?? '' }
    }
    if (raw.status === 'already_member') return { status: 'already_member', matchId: raw.matchId }
    return { status: 'not_found', matchId: raw.matchId }
}

/** 승계한 기기의 초대 쿠키를 지운다 — 자리가 사라졌으니 열쇠도 남기지 않는다(서버 액션·라우트 핸들러에서만) */
export async function forgetGuestClaim(token: string): Promise<void> {
    const store = await cookies()
    store.delete(inviteGuestCookie(token))
    store.delete(inviteMeCookie(token))
}
