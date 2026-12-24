'use server'

import { refresh } from 'next/cache'
import { after } from 'next/server'

import { LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import { gameErrorMessage } from '@/lib/games/errors'
import { cleanSets, validateRecordInput, validateSets, type RecordInput } from '@/lib/games/input'
import { recomputePersonalNtrpFor } from '@/lib/games/recompute'
import { createClient } from '@/lib/supabase/server'
import type { CourtSurface, GameSet } from '@/types'
import type { ActionResult } from '@/lib/actions/result'


/**
 * 게임 쓰기의 다시 그리기 — 지금 화면의 동적 데이터만(`refresh()`). 12-17 3단계(`docs/perf/navigation-latency.md`).
 * 예전에는 `revalidatePath('/', 'layout')`으로 (main) 전체를 무효화했다 — 그 한 줄이 클라이언트의 프리패치 캐시를
 * 통째로 버려 보이는 링크가 모두 다시 받고, 액션이 부른 화면과 클라이언트의 `router.refresh()`가 겹쳐 같은 화면을 2~3번 그렸다.
 * 다른 화면(홈·통계·매칭 상세)은 동적 경로라 옮겨 갈 때 새로 받는다(`staleTimes.dynamic` = 0).
 */
function redraw(): void {
    refresh()
}

/**
 * 레이팅 캐시(`users.personal_ntrp`·`personal_step`) 다시 계산 — **응답을 보낸 뒤**(`after`)에 한다.
 * 게임은 이미 저장됐고, 이 캐시는 랭킹과 다음 게임의 스냅샷이 읽는 값이라 사용자를 기다리게 할 이유가 없다
 * (전에는 참가자 수만큼 조회·재생·UPDATE를 마칠 때까지 저장 응답이 늦었다). 실패해도 저장은 그대로다.
 */
function recomputeAfterResponse(memberIds: string[]): void {
    if (memberIds.length === 0) return
    after(() => recomputePersonalNtrpFor(memberIds))
}

function asIds(value: unknown): string[] {
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

/**
 * 경기 기록(직접 기록 — 매칭 없이 친 경기). 공통 정보 + **게임 배열**을 한 번에 받아 게임마다 한 줄로 넣는다(0105 —
 * 한 게임 = 스코어 하나, 게임마다 대진이 다를 수 있다). 저장되는 순간 참가 회원 전원의 전적·통계에 반영된다
 * (확인 단계 없음, 틀리면 참가자 누구나 고친다). **같은 요청 키는 한 번만 저장된다**(0145 — 폼이 내용마다 키를 만든다). 매칭 안의 게임은 `saveMatchBoardAction`(save_match_games).
 */
export async function recordGameAction(input: RecordInput, requestKey: string): Promise<ActionResult & { gameIds?: string[] }> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const invalid = validateRecordInput(input, user.id)
    if (invalid) return { error: invalid }

    // 요청 키(0145) — 저장됐는데 응답만 끊긴 뒤 다시 눌러도 한 번만 저장된다(두 번째는 처음의 결과가 그대로 온다)
    const { data, error } = await supabase.rpc('record_game_once', {
        p_request_key: requestKey,
        p_match_type: input.matchType,
        p_played_at: input.playedAt ?? null,
        p_played_time: input.playedTime ?? null,
        p_duration_minutes: input.durationMinutes ?? null,
        p_surface: input.surface ?? null,
        p_court_name: input.courtName ?? null,
        p_court_no: input.courtNo ?? null,
        p_notes: input.notes ?? null,
        p_games: input.games.map((g) => ({
            players: g.players.map((p) =>
                p.userId
                    ? { team: p.team, slot: p.slot, userId: p.userId }
                    : { team: p.team, slot: p.slot, name: p.name?.trim(), hand: p.hand ?? null, ntrp: p.ntrp ?? null, gender: p.gender ?? null },
            ),
            sets: cleanSets(g.sets, input.matchType),
        })),
    })
    if (error) return { error: gameErrorMessage(error.message, '경기를 저장하지 못했습니다.') }

    const result = (data ?? {}) as { gameIds?: unknown; memberIds?: unknown }
    recomputeAfterResponse(asIds(result.memberIds))
    redraw()
    return { error: null, gameIds: asIds(result.gameIds) }
}

export type GameUpdateInput = {
    /** 스코어 하나 */
    sets: GameSet[]
    notes?: string
    // 매칭 밖 게임만 고칠 수 있다(매칭 게임은 매칭 값을 따른다 — DB가 무시한다)
    playedAt?: string
    playedTime?: string
    durationMinutes?: number
    surface?: CourtSurface
    courtName?: string
    courtNo?: string
}

/** 스코어·메모 수정. 선수 구성은 못 바꾼다 — 지우고 다시 기록한다. 고치면 다른 참가자에게 알림이 간다. */
export async function updateGameAction(gameId: string, input: GameUpdateInput): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const invalid = validateSets(input.sets)
    if (invalid) return { error: invalid }

    const { data, error } = await supabase.rpc('update_game', {
        p_game_id: gameId,
        p_sets: input.sets,
        p_notes: input.notes ?? null,
        p_played_at: input.playedAt ?? null,
        p_played_time: input.playedTime ?? null,
        p_surface: input.surface ?? null,
        p_court_name: input.courtName ?? null,
        p_duration_minutes: input.durationMinutes ?? null,
        p_court_no: input.courtNo?.trim() || null,
    })
    if (error) return { error: gameErrorMessage(error.message, '경기를 수정하지 못했습니다.') }

    recomputeAfterResponse(asIds(data))
    redraw()
    return { error: null }
}

export async function deleteGameAction(gameId: string): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const { data, error } = await supabase.rpc('delete_game', { p_game_id: gameId })
    if (error) return { error: gameErrorMessage(error.message, '경기를 삭제하지 못했습니다.') }

    recomputeAfterResponse(asIds(data))
    redraw()
    return { error: null }
}

/** 매칭 밖 게임의 확정(잠금) — 기록한 사람만, 되돌릴 수 없다(0118, DB도 `p_locked: false`를 거절한다). */
export async function lockGameAction(gameId: string): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const { error } = await supabase.rpc('set_game_locked', { p_game_id: gameId, p_locked: true })
    if (error) return { error: gameErrorMessage(error.message, '처리하지 못했습니다.') }

    redraw()
    return { error: null }
}
