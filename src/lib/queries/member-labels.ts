import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { memberLabel } from '@/lib/profile/mask-name'
import type { Database } from '@/types/supabase'

/** 회원 id → 화면의 이름(「닉네임(김*수)」 · 나는 「닉네임(홍길동)」 · 탈퇴는 「탈퇴한 회원」) */
export type MemberLabels = ReadonlyMap<string, string>

/**
 * 이름 표기의 서버 길목(12-15 밤 — 남의 실명은 브라우저로 보내지 않는다). id 여럿을 한 번에 읽어 라벨로 만든다.
 * 회원 세션 클라이언트(`users_select`는 authenticated)든 service_role(푸시 발송)이든 받는다. `viewerId`가 없으면 전부 남으로 가린다.
 */
export async function fetchMemberLabels(
    supabase: SupabaseClient<Database>, ids: Iterable<string | null | undefined>, viewerId: string | null,
): Promise<Map<string, string>> {
    const list = [...new Set([...ids].filter((id): id is string => !!id))]
    if (list.length === 0) return new Map()
    const { data } = await supabase.from('users').select('id, name, nickname, deleted_at').in('id', list)
    return new Map((data ?? []).map((u) => [
        u.id,
        memberLabel({ name: u.name, nickname: u.nickname, deleted: u.deleted_at != null }, { self: u.id === viewerId }),
    ]))
}
