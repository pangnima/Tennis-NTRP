import 'server-only'

import { parseMutedGroups } from '@/lib/notifications/prefs'
import { fetchGamesByPlayer } from '@/lib/queries/games'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Json } from '@/types/supabase'

import { buildWeeklyReport, type Week } from './weekly'

/**
 * 주간 리포트 발송(0139) — 예약 라우트(`/api/weekly-report`, Vercel Cron 월요일 아침)만 부른다.
 *
 * 받는 사람 = **휴대폰 알림을 켠 회원 ∩ 그 주에 스코어 게임을 친 회원** − 「받을 알림」에서 주간 리포트를 끈 회원(0162).
 * 알림을 끈 회원에게는 쌓지 않는다
 * (그 회원의 입구는 통계 화면의 「지난주 리포트」 링크다). 먼저 그 주의 선수를 쿼리 한 번으로 뽑아, 치지 않은 회원의 전적은 읽지 않는다.
 * 알림 INSERT가 곧 휴대폰 알림이다(DB 트리거 `notifications_push_dispatch`). 주마다 한 번은 `dedupe_key`가 지킨다 —
 * 같은 주를 다시 돌려도 더 쌓이지 않는다.
 *
 * **이름을 싣지 않는다** — payload는 숫자뿐이다(최다 파트너는 화면에서만 만든다).
 * 숫자는 화면(`/weekly`)과 같은 함수(`buildWeeklyReport`)가 만든다.
 */
export type WeeklySendResult =
    | { ok: false; reason: 'not_configured' | 'query_failed' }
    | { ok: true; candidates: number; sent: number; skipped: number; overflow: number }

/** 한 번에 처리하는 회원 수 — 넘치면 로그로 남기고 결과의 `overflow`에 싣는다(라우트가 운영 알림을 보낸다 — 상한을 올릴 신호다) */
const MAX_RECIPIENTS = 300
/** 동시에 읽는 회원 수 */
const CHUNK = 10
const PAGE = 1000

type Admin = NonNullable<ReturnType<typeof createAdminClient>>

/** 그 주에 스코어 게임을 친 회원 — PostgREST의 한 번 응답 상한(1,000행)을 넘겨 읽는다 */
async function fetchWeekPlayerIds(admin: Admin, week: Week): Promise<Set<string> | null> {
    const ids = new Set<string>()
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await admin
            .from('games')
            .select('sets, players:game_players(user_id)')
            .gte('played_at', week.start).lte('played_at', week.end)
            .order('id').range(from, from + PAGE - 1)
        if (error) return null
        for (const game of data ?? []) {
            if (!Array.isArray(game.sets) || game.sets.length === 0) continue
            for (const player of game.players) if (player.user_id) ids.add(player.user_id)
        }
        if ((data ?? []).length < PAGE) return ids
    }
}

/** 휴대폰 알림을 켠 회원 — 구독(기기) 행이 응답 상한(1,000)을 넘어도 빠지는 사람이 없게 쪽으로 읽는다 */
async function fetchSubscriberIds(admin: Admin): Promise<Set<string> | null> {
    const ids = new Set<string>()
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await admin.from('push_subscriptions').select('user_id').order('endpoint').range(from, from + PAGE - 1)
        if (error) return null
        for (const row of data ?? []) ids.add(row.user_id)
        if ((data ?? []).length < PAGE) return ids
    }
}

async function sendOne(admin: Admin, userId: string, selfNtrp: number | null, week: Week): Promise<boolean> {
    const games = await fetchGamesByPlayer(admin, userId)
    if (!games) return false
    const report = buildWeeklyReport(games, userId, week, selfNtrp)
    if (report.games === 0) return false
    const payload: Json = {
        weekStart: week.start, weekEnd: week.end,
        games: report.games, wins: report.wins, losses: report.losses, draws: report.draws,
        ntrpDelta: report.ntrpDelta === null ? null : Math.round(report.ntrpDelta * 10_000) / 10_000,
    }
    const { data, error } = await admin.rpc('send_notifications', {
        p_user_ids: [userId], p_type: 'weekly_report', p_match_id: null, p_game_id: null, p_actor: null,
        p_payload: payload, p_dedupe_key: `weekly_report:${week.start}`,
    })
    if (error) {
        console.error('[weekly-report] 알림을 넣지 못했습니다', error.message)
        return false
    }
    return (data ?? 0) > 0
}

export async function sendWeeklyReports(week: Week): Promise<WeeklySendResult> {
    const admin = createAdminClient()
    if (!admin) return { ok: false, reason: 'not_configured' }

    const [subs, players] = await Promise.all([fetchSubscriberIds(admin), fetchWeekPlayerIds(admin, week)])
    if (!subs || !players) return { ok: false, reason: 'query_failed' }
    const all = [...subs].filter((id) => players.has(id)).sort()
    const overflow = Math.max(0, all.length - MAX_RECIPIENTS)
    if (overflow > 0) console.error(`[weekly-report] 받는 사람 ${all.length}명 — ${MAX_RECIPIENTS}명만 보냈습니다`)
    const candidates = all.slice(0, MAX_RECIPIENTS)
    if (candidates.length === 0) return { ok: true, candidates: 0, sent: 0, skipped: 0, overflow }

    const { data: users, error } = await admin.from('users').select('id, ntrp, push_muted_groups').in('id', candidates)
    if (error) return { ok: false, reason: 'query_failed' }
    const ntrpOf = new Map((users ?? []).map((u) => [u.id, u.ntrp === null ? null : Number(u.ntrp)]))
    // 「받을 알림」에서 주간 리포트를 끈 회원(0162)에게는 쌓지 않는다 — 이 알림은 받는 회원에게만 만든다
    const muted = new Set((users ?? []).filter((u) => parseMutedGroups(u.push_muted_groups).includes('report')).map((u) => u.id))
    const targets = candidates.filter((id) => !muted.has(id))

    let sent = 0
    for (let i = 0; i < targets.length; i += CHUNK) {
        const results = await Promise.all(targets.slice(i, i + CHUNK).map((id) => sendOne(admin, id, ntrpOf.get(id) ?? null, week)))
        sent += results.filter(Boolean).length
    }
    return { ok: true, candidates: targets.length, sent, skipped: targets.length - sent, overflow }
}
