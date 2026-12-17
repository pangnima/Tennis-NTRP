import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { toPersonalMatches } from '@/lib/games/perspective'
import { fetchGamesByPlayer } from '@/lib/queries/games'
import { roundRating } from '@/lib/rating/elo'
import { replayPersonalRatings } from '@/lib/rating/personal-rating'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Database } from '@/types/supabase'

/**
 * 한 사람의 캐시를 다시 계산한다. **조회가 실패하면 아무것도 쓰지 않는다** —
 * 12-17 3단계에서 찾은 구멍: 예전에는 조회 실패(`data` 없음)를 「게임 0건」으로 오해해
 * `personal_ntrp`·`personal_step`을 **null로 덮어썼다**(랭킹·참가자 표의 값이 사라진다).
 * 게임 0건은 진짜 0건일 때만(조회가 성공하고 빈 배열) null로 쓴다.
 */
async function recomputeOne(supabase: SupabaseClient<Database>, userId: string): Promise<void> {
    const games = await fetchGamesByPlayer(supabase, userId)
    if (!games) return
    const matches = toPersonalMatches(games, userId)

    const memberIds = [...new Set(matches.flatMap((m) => [m.opponentUserId, m.opponent2UserId, m.partnerUserId, userId]))]
        .filter((id): id is string => !!id)
    const { data: members, error: membersError } = await supabase.from('users').select('id, ntrp').in('id', memberIds)
    // 상대의 자가선언 NTRP가 없으면 재생 결과가 달라진다 — 실패한 조회로 덮지 않는다
    if (membersError) return
    const ntrpById = new Map<string, number>()
    for (const r of members ?? []) if (r.ntrp != null) ntrpById.set(r.id, r.ntrp)

    const snap = replayPersonalRatings(matches, ntrpById.get(userId) ?? null, (id) => ntrpById.get(id))
    // 표시용 3자리로 반올림해 캐시한다 — 원값(배정밀도)을 그대로 두면 이 값을 읽는 스냅샷·라벨에 긴 소수가 샌다
    const personalNtrp = snap.matchesPlayed > 0 ? roundRating(snap.rating) : null
    // 칸(티어 × 3 + 단계)은 강등 완충 때문에 값만으로는 알 수 없다 — 같은 재생의 결과를 함께 캐시한다(0123)
    const personalStep = snap.matchesPlayed > 0 ? snap.rung : null
    await supabase.from('users').update({ personal_ntrp: personalNtrp, personal_step: personalStep }).eq('id', userId)
}

/**
 * 게임을 기록·수정·삭제한 뒤 **참가 회원 전원**의 레이팅 캐시(`users.personal_ntrp` · 티어 사다리의 칸 `personal_step`)를 다시 계산한다.
 * 랭킹·참가자 표와 다음 게임의 NTRP 스냅샷이 이 캐시를 읽으므로 행동한 사람 것만 고치면 남의 값이 낡는다.
 *
 * **호출은 액션이 응답을 보낸 뒤**(`after()`, 12-17 3단계) — 저장은 이미 끝났고 이 값은 다음 화면이 읽는다.
 * 사용자를 기다리게 하지 않으려고 게임 저장 액션들이 `after()` 안에서 부른다(`lib/actions/games.ts`·`matches.ts`).
 *
 * **service_role 키(`SUPABASE_SERVICE_ROLE_KEY`)가 꼭 있어야 한다**(0103) — `personal_ntrp`·`personal_step`은 회원이 스스로 고칠 수 없게
 * DB 트리거(`guard_user_protected_columns`)가 잠갔다. 랭킹이 읽는 값이라 본인 세션으로 쓰게 두면 누구나 자기 레이팅을 올린다.
 * 키가 없으면 아무것도 갱신되지 않는다(백필 `npm run db:backfill-personal-ntrp`가 따라잡는다).
 * best-effort — 실패해도 이미 저장된 게임은 그대로다. 다음 쓰기나 백필이 따라잡는다.
 */
export async function recomputePersonalNtrpFor(memberIds: string[]): Promise<void> {
    try {
        const admin = createAdminClient()
        if (!admin) return
        await Promise.all([...new Set(memberIds)].map((id) => recomputeOne(admin, id)))
    } catch {
        // 캐시 갱신 실패는 본 작업 성공에 영향을 주지 않는다.
    }
}
