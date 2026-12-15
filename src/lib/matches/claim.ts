import 'server-only'

import { cookies } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'

import { recomputePersonalNtrpFor } from '@/lib/games/recompute'
import { findGuestNameByRef } from '@/lib/matches/guest-link'
import { inviteGuestCookie, inviteMeCookie, isGuestKey, toInviteView } from '@/lib/matches/invite'
import type { Database } from '@/types/supabase'

/** DB `claim_match_guest`(0130~0133)가 돌려주는 상태 — 오류가 아니라 값으로 온다(승계는 덤이라 로그인을 깨뜨리면 안 된다) */
export type GuestClaim =
    | { status: 'claimed'; matchId: string; guestName: string }
    | { status: 'already_member' | 'not_found'; matchId?: string }

/**
 * 이 기기가 아는 비회원 자리를 **회원 계정으로 승계**한다(0130·0131) — 가입·로그인을 마친 직후에 부른다.
 *
 * 열쇠는 셋, 아는 것만 보낸다: ① 등록한 기기의 비회원 id(0109 httpOnly 쿠키) ② **전용 링크가 가리킨 이름**(`linkName` —
 * 호스트가 그 사람에게 건넨 링크, `guest-link.ts`) ③ 초대 화면에서 고른 내 이름(`invite_me` 쿠키 — 참가자가 대신 이름을
 * 올려 둔 자리를 그 사람이 가져오는 길). 링크가 쿠키의 이름보다 먼저다 — 방금 연 링크가 가장 최근의 뜻이고, 비로그인으로
 * 열었을 때도 링크가 그 쿠키를 덮어쓴다. id가 통하지 않으면(빼고 같은 이름으로 다시 올린 자리) 이름으로 한 번 더 본다.
 * 자리 수가 그대로라 정원이 찬 매칭에서도 되고, 그 매칭 게임의 그 이름 비회원 선수가 내 계정으로 이어져 전적·통계가 내 것이 된다.
 * **최종 확정 전 · 자동 확정 시각(경기 종료 + 24시간) 전에만** 된다(0132·0133 — 확정된 기록과 남의 레이팅은 승계로 바뀌지 않는다).
 * 승계가 안 되면(열쇠 없음·이미 남이 가져감·기한 지남) null·상태를 주고, 참가는 지금처럼 `join_match`가
 * 이어받는다 — 승계 실패로 로그인이 막히지 않는다.
 */
export async function claimInvitedGuest(supabase: SupabaseClient<Database>, token: string, linkName?: string | null): Promise<GuestClaim | null> {
    const store = await cookies()
    const guestId = store.get(inviteGuestCookie(token))?.value
    const name = linkName?.trim() || store.get(inviteMeCookie(token))?.value?.trim()
    const keys = [isGuestKey(guestId) ? { p_guest_id: guestId } : null, name ? { p_guest_name: name } : null].filter((k) => k !== null)

    let last: GuestClaim | null = null
    for (const key of keys) {
        const { data, error } = await supabase.rpc('claim_match_guest', { p_token: token, ...key })
        if (error) continue
        const raw = (data ?? {}) as { status?: string; matchId?: string; guestName?: string; memberIds?: string[] }
        if (raw.status === 'claimed') {
            // 레이팅 캐시를 다시 계산한다 — 그 게임들의 선수 스냅샷이 비회원에서 회원으로 바뀌었다.
            // 대상은 DB가 준다: 명단의 회원 ∪ 그 매칭 게임의 회원 선수(매칭을 떠났어도 게임에 남은 사람 — 0132)
            await recomputePersonalNtrpFor(raw.memberIds ?? [])
            return { status: 'claimed', matchId: raw.matchId ?? '', guestName: raw.guestName ?? '' }
        }
        if (raw.status === 'already_member') return { status: 'already_member', matchId: raw.matchId }
        last = { status: 'not_found', matchId: raw.matchId }
    }
    return last
}

/**
 * 전용 링크의 꼬리표(`?g=`)가 가리키는 비회원 이름 — 명단(`get_invited_match`, 로그인 없이도 읽힌다)의 비회원 이름과 맞춰 본다.
 * 꼬리표가 없거나 그 이름이 명단에 없으면(승계됨·빠짐·닫힌 링크) null — 공용 링크처럼 다룬다.
 */
export async function guestNameFromLink(supabase: SupabaseClient<Database>, token: string, ref: string | null | undefined): Promise<string | null> {
    if (!ref) return null
    const { data, error } = await supabase.rpc('get_invited_match', { p_token: token })
    if (error) return null
    const names = (toInviteView(data)?.roster ?? []).filter((r) => r.kind === 'guest').map((r) => r.name)
    return findGuestNameByRef(token, names, ref)
}

/** 승계한 기기의 초대 쿠키를 지운다 — 자리가 사라졌으니 열쇠도 남기지 않는다(서버 액션·라우트 핸들러에서만) */
export async function forgetGuestClaim(token: string): Promise<void> {
    const store = await cookies()
    store.delete(inviteGuestCookie(token))
    store.delete(inviteMeCookie(token))
}
