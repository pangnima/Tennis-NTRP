import 'server-only'

import { hostLabel, maskName } from '@/lib/profile/mask-name'
import { createClient } from '@/lib/supabase/server'

export type BlockedMember = { id: string; label: string; nickname: string; profileImage?: string; deleted: boolean; blockedAt: string }

/** 내가 이 회원을 차단했는가 — 내가 한 차단만 보인다(상대가 나를 차단했는지는 알 수 없다) */
export async function fetchIsBlockedByMe(targetId: string): Promise<boolean> {
    const supabase = await createClient()
    const { data } = await supabase.from('user_blocks').select('blocked_id').eq('blocked_id', targetId).maybeSingle()
    return data != null
}

/** 내 정보의 「차단한 회원」 — 최근 차단부터 */
export async function fetchBlockedMembers(): Promise<BlockedMember[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('user_blocks')
        .select('created_at, member:users!user_blocks_blocked_id_fkey(id, name, nickname, profile_image, deleted_at)')
        .order('created_at', { ascending: false })
    return (data ?? []).flatMap((row): BlockedMember[] => {
        const m = row.member
        if (!m) return []
        const deleted = m.deleted_at != null
        const nickname = deleted ? '' : (m.nickname ?? '')
        return [{
            id: m.id, label: deleted ? m.name : hostLabel(nickname, maskName(m.name)), nickname,
            profileImage: m.profile_image ?? undefined, deleted, blockedAt: row.created_at,
        }]
    })
}
