'use server'

import { LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { gameErrorMessage } from '@/lib/games/errors'
import { planUpserts, validateImportPlan, type ImportPlan } from '@/lib/matches/bracket-import'
import { createClient } from '@/lib/supabase/server'
import type { MatchType } from '@/types'
import type { Json } from '@/types/supabase'

const NOT_FOUND = '가져올 매칭을 찾지 못했습니다.'
const READ_FAILED = '매칭의 지금 상태를 읽지 못했습니다. 잠시 후 다시 눌러 주세요.'

/**
 * 대진표(`/bracket`)의 명단 · 대진을 **방금 만든 내 매칭**에 넣는다 — 비회원(`add_match_guest`)을 명단 순서대로, 그다음 예정 게임을
 * 한 번에(`save_match_games`). 새 쓰기 문을 만들지 않는다 — 참가자 표의 [+ 비회원 추가] · 게임 보드 저장과 같은 RPC다.
 *
 * **다시 눌러도 겹치지 않는다**(응답만 끊긴 저장 · 중간에 멈춘 저장): 이미 명단에 있는 이름은 건너뛰고, 게임은 매칭에 게임이 하나도
 * 없을 때만 넣는다(게임 저장은 한 트랜잭션이라 일부만 들어간 상태가 없다). 계획은 서버에서 다시 검사한다(`validateImportPlan`).
 * 알림은 가지 않는다 — 참가 회원이 나뿐이고(행위자는 빠진다) 예정 게임은 알리지 않는다. 화면은 부른 쪽이 매칭으로 옮긴다(다시 그리지 않는다).
 */
export async function importBracketAction(matchId: string, plan: ImportPlan): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const { data: match, error: matchError } = await supabase.from('matches').select('host_id, match_type').eq('id', matchId).maybeSingle()
    if (matchError) return { error: READ_FAILED }
    if (!match || match.host_id !== user.id) return { error: NOT_FOUND }
    const matchType = match.match_type as MatchType
    const invalid = validateImportPlan(plan, matchType)
    if (invalid) return { error: invalid }

    const { data: present, error: guestError } = await supabase.from('match_guests').select('name').eq('match_id', matchId)
    if (guestError) return { error: READ_FAILED }
    const have = new Set((present ?? []).map((guest) => guest.name))
    for (const guest of plan.guests) {
        const name = guest.name.trim()
        if (have.has(name)) continue
        const { error } = await supabase.rpc('add_match_guest', {
            p_match_id: matchId, p_name: name, p_ntrp: guest.ntrp, p_gender: guest.gender ?? null, p_hand: null,
        })
        // 같은 이름이 이미 있다 = 앞선 시도가 넣었다(읽은 뒤에 들어온 것) — 넣은 것으로 본다
        if (error && !/guest_name_taken/.test(error.message)) return { error: gameErrorMessage(error.message, '참가자를 넣지 못했습니다.') }
    }

    if (plan.games.length === 0) return { error: null }
    const { count, error: countError } = await supabase.from('games').select('id', { count: 'exact', head: true }).eq('match_id', matchId)
    if (countError || count === null) return { error: READ_FAILED }
    if (count > 0) return { error: null }
    const { error } = await supabase.rpc('save_match_games', {
        p_match_id: matchId, p_upserts: planUpserts(plan, user.id, matchType) as unknown as Json, p_deletes: [],
    })
    if (error) return { error: gameErrorMessage(error.message, '대진을 넣지 못했습니다.') }
    return { error: null }
}
