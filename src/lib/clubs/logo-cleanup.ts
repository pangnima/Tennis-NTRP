import 'server-only'

import { CLUB_LOGO_BUCKET } from '@/lib/clubs/logo'
import type { createClient } from '@/lib/supabase/server'

type ServerClient = Awaited<ReturnType<typeof createClient>>

/**
 * 닫히는 클럽의 로고 치우기(0159) — 마지막 회원이 나가면(탈퇴 포함) 클럽이 닫히는데, 닫힌 클럽의 폴더는 아무도 지울 수 없다
 * (Storage 정책이 「그 클럽의 클럽장」에게만 연다). 그래서 **나가기 전에** 로고를 떼고 파일을 지운다 — 회원 세션 그대로.
 *
 * 대상은 내가 클럽장이고 회원이 나뿐인 클럽이다. `clubId`를 주면 그 클럽만(클럽 나가기), 없으면 전부(탈퇴).
 * 뒷정리라 실패해도 나가기 · 탈퇴는 그대로 간다(부르는 쪽이 예외를 삼킨다).
 */
export async function clearLastOwnerLogos(supabase: ServerClient, userId: string, clubId?: string): Promise<void> {
    let query = supabase.from('club_members').select('clubs(id, member_count, logo_path)').eq('user_id', userId).eq('role', 'owner')
    if (clubId) query = query.eq('club_id', clubId)
    const { data } = await query
    for (const { clubs: club } of data ?? []) {
        if (!club?.logo_path || club.member_count > 1) continue
        const { data: old } = await supabase.rpc('set_club_logo', { p_club_id: club.id, p_path: null })
        if (old) await supabase.storage.from(CLUB_LOGO_BUCKET).remove([old])
    }
}
