'use server'

import { refresh } from 'next/cache'

import { callRpc, LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { CLUB_NOTE_MAX, isClubRole, validateClubInput, type ClubInput } from '@/lib/clubs/club'
import { CLUB_LOGO_BUCKET, isClubLogoPath } from '@/lib/clubs/logo'
import { clearLastOwnerLogos } from '@/lib/clubs/logo-cleanup'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { recurringInputError, type ClubRecurringInput } from '@/lib/clubs/recurring'
import { gameErrorMessage } from '@/lib/games/errors'
import { createClient } from '@/lib/supabase/server'

/**
 * 클럽(0151)의 쓰기 — 전부 RPC다. 자격(클럽장 · 운영진 · 회원)과 상한은 DB가 본다(`lock_club_role`).
 * **오픈 스위치가 꺼진 배포에서는 전부 거절한다**(`lib/clubs/open.ts`) — 화면만 숨기면 액션은 열려 있다.
 */
const CLOSED: ActionResult = { error: '클럽은 아직 열리지 않았습니다.' }

type Run = Parameters<typeof callRpc>[0]

async function clubRpc(run: Run, fallback: string): Promise<ActionResult> {
    if (!CLUBS_OPEN) return CLOSED
    return callRpc(run, fallback)
}

/**
 * 클럽 만들기 — 만든 사람이 클럽장이다. 요청 키(0148과 같다)가 붙어, 응답만 끊긴 [클럽 만들기]를 다시 눌러도
 * 「이미 쓰는 이름」이 아니라 처음 만든 클럽이 돌아온다.
 */
export async function createClubAction(input: ClubInput, requestKey: string): Promise<ActionResult & { clubId?: string }> {
    if (!CLUBS_OPEN) return CLOSED
    const invalid = validateClubInput(input)
    if (invalid) return { error: invalid }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { data, error } = await supabase.rpc('create_club_once', {
        p_request_key: requestKey, p_name: input.name.trim(), p_intro: input.intro.trim() || null, p_region: input.region, p_listed: input.listed,
    })
    if (error) return { error: gameErrorMessage(error.message, '클럽을 만들지 못했습니다.') }
    refresh()
    return { error: null, clubId: data }
}

/** 클럽 고치기 — 클럽장만. 비공개로 바꾸면 기다리던 가입 신청은 지워진다(알리지 않는다) */
export async function updateClubAction(clubId: string, input: ClubInput): Promise<ActionResult> {
    const invalid = validateClubInput(input)
    if (invalid) return { error: invalid }
    return clubRpc(
        (s) => s.rpc('update_club', { p_club_id: clubId, p_name: input.name.trim(), p_intro: input.intro.trim() || null, p_region: input.region, p_listed: input.listed }),
        '클럽을 고치지 못했습니다.',
    )
}

/** 공개 클럽 가입 신청 — 클럽장 · 운영진에게 알림이 간다(같은 사람의 신청은 하루 1건) */
export async function applyClubAction(clubId: string, note: string): Promise<ActionResult> {
    const trimmed = note.trim()
    if (trimmed.length > CLUB_NOTE_MAX) return { error: `가입 인사는 ${CLUB_NOTE_MAX}자까지 쓸 수 있습니다.` }
    return clubRpc((s) => s.rpc('apply_club', { p_club_id: clubId, p_note: trimmed || null }), '가입 신청을 보내지 못했습니다.')
}

/** 신청 취소 — 알리지 않는다 */
export async function cancelClubApplicationAction(clubId: string): Promise<ActionResult> {
    return clubRpc((s) => s.rpc('cancel_club_application', { p_club_id: clubId }), '신청을 취소하지 못했습니다.')
}

/** 가입 신청에 답한다 — 승인이면 클럽 회원이 되고 본인에게 알림, 거절이면 신청만 지운다(알리지 않는다) */
export async function decideClubApplicationAction(clubId: string, userId: string, approve: boolean): Promise<ActionResult> {
    return clubRpc(
        (s) => s.rpc('decide_club_application', { p_club_id: clubId, p_user_id: userId, p_approve: approve }),
        approve ? '승인하지 못했습니다.' : '거절하지 못했습니다.',
    )
}

/** 초대 링크로 가입 — 신청 · 승인 없이 바로 클럽 회원이 된다(링크는 클럽장 · 운영진이 건넨다). 돌려주는 것은 그 클럽의 id */
export async function joinClubAction(token: string): Promise<ActionResult & { clubId?: string }> {
    if (!CLUBS_OPEN) return CLOSED
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { data, error } = await supabase.rpc('join_club', { p_token: token })
    if (error) return { error: gameErrorMessage(error.message, '클럽에 가입하지 못했습니다.') }
    return { error: null, clubId: data }
}

/**
 * 클럽 나가기 — 클럽장이면 가장 오래된 운영진(없으면 회원)이 잇고, 마지막 한 명이면 클럽이 닫힌다.
 * 지금 화면을 다시 그리지 않는다 — 나간 클럽의 화면은 더 볼 수 없는 화면일 수 있다(비공개). 누른 쪽이 클럽 목록으로 옮겨 간다.
 */
export async function leaveClubAction(clubId: string): Promise<ActionResult> {
    if (!CLUBS_OPEN) return CLOSED
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    // 내가 마지막 회원이면 클럽이 닫힌다 — 닫힌 뒤에는 아무도 로고 파일을 지울 수 없어 나가기 전에 치운다(0159)
    await clearLastOwnerLogos(supabase, user.id, clubId).catch(() => undefined)
    const { error } = await supabase.rpc('leave_club', { p_club_id: clubId })
    return { error: error ? gameErrorMessage(error.message, '클럽에서 나가지 못했습니다.') : null }
}

/** 내보내기 — 운영진은 회원을, 클럽장은 운영진까지. 알리지 않는다 */
export async function removeClubMemberAction(clubId: string, userId: string): Promise<ActionResult> {
    return clubRpc((s) => s.rpc('remove_club_member', { p_club_id: clubId, p_user_id: userId }), '내보내지 못했습니다.')
}

/** 역할 바꾸기 — 클럽장만. `officer` 운영진 지정 · `member` 운영진 해제 · `owner` 클럽장 넘기기(나는 운영진으로 남는다) */
export async function setClubRoleAction(clubId: string, userId: string, role: string): Promise<ActionResult> {
    if (!isClubRole(role)) return { error: '역할을 다시 골라 주세요.' }
    return clubRpc((s) => s.rpc('set_club_role', { p_club_id: clubId, p_user_id: userId, p_role: role }), '역할을 바꾸지 못했습니다.')
}

/** 초대 링크 다시 만들기(옛 링크는 무효) · 끄기 — 클럽장 · 운영진. 지금의 토큰을 돌려준다(끄면 null) */
export async function setClubInviteAction(clubId: string, enabled: boolean): Promise<ActionResult & { token?: string | null }> {
    if (!CLUBS_OPEN) return CLOSED
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { data, error } = await supabase.rpc('set_club_invite', { p_club_id: clubId, p_enabled: enabled })
    if (error) return { error: gameErrorMessage(error.message, enabled ? '초대 링크를 만들지 못했습니다.' : '초대 링크를 끄지 못했습니다.') }
    refresh()
    return { error: null, token: data ?? null }
}

/**
 * 로고 정하기 · 떼기(0159) — **클럽장만**. `path`는 브라우저가 방금 이 클럽의 폴더에 올린 파일의 경로이고, null이면 로고를 뗀다.
 * DB가 자격과 「이 클럽 폴더의 실제 파일」인지를 다시 본다. 바뀌기 전의 파일은 여기서 지운다(best-effort — 로고는 이미 바뀌었다).
 */
export async function setClubLogoAction(clubId: string, path: string | null): Promise<ActionResult> {
    if (!CLUBS_OPEN) return CLOSED
    if (path !== null && !isClubLogoPath(path, clubId)) return { error: '올릴 수 없는 그림입니다. 다시 골라 주세요.' }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }
    const { data: old, error } = await supabase.rpc('set_club_logo', { p_club_id: clubId, p_path: path })
    if (error) return { error: gameErrorMessage(error.message, '로고를 바꾸지 못했습니다.') }
    if (old) await supabase.storage.from(CLUB_LOGO_BUCKET).remove([old])
    refresh()
    return { error: null }
}

/** 이 클럽의 알림 끄기 · 켜기(0159) — 클럽 회원 누구나 제 것만. 끄면 새 매칭 · 새 공지 알림을 받지 않는다(아무에게도 알리지 않는다) */
export async function setClubMutedAction(clubId: string, muted: boolean): Promise<ActionResult> {
    return clubRpc((s) => s.rpc('set_club_muted', { p_club_id: clubId, p_muted: muted }), '알림 설정을 바꾸지 못했습니다.')
}

/**
 * 정기 모임 저장(0160) — 클럽장 · 운영진. 클럽당 하나라 다시 저장하면 그 틀을 고친다.
 * 틀은 매칭 만들기 폼의 기본값일 뿐이다 — 저장해도 매칭이 생기지 않고 아무에게도 알리지 않는다.
 */
export async function saveClubRecurringAction(clubId: string, input: ClubRecurringInput): Promise<ActionResult> {
    const invalid = recurringInputError(input)
    if (invalid) return { error: invalid }
    return clubRpc(
        (s) => s.rpc('save_club_recurring', {
            p_club_id: clubId, p_weekday: input.weekday, p_start_time: input.startTime, p_duration_minutes: input.durationMinutes,
            p_match_type: input.matchType, p_surface: input.surface, p_court_name: input.courtName.trim(), p_court_no: input.courtNo?.trim() || null,
            p_capacity: input.capacity, p_court_fee: input.courtFee, p_title: input.title.trim(), p_notes: input.notes?.trim() || null,
        }),
        '정기 모임을 저장하지 못했습니다.',
    )
}

/** 정기 모임 지우기 — 클럽장 · 운영진. 이미 만든 매칭은 그대로다 */
export async function deleteClubRecurringAction(clubId: string): Promise<ActionResult> {
    return clubRpc((s) => s.rpc('delete_club_recurring', { p_club_id: clubId }), '정기 모임을 지우지 못했습니다.')
}
