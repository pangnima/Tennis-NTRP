import 'server-only'

import type { Racket, RacketLog } from '@/lib/rackets/racket'
import { STRING_TYPES, type StringType, type UsageGame } from '@/lib/rackets/string-health'
import { buildRacketViews, type RacketView } from '@/lib/rackets/view'
import { todayIsoKst } from '@/lib/format'
import { fetchUserGamesRaw } from '@/lib/queries/games'
import { createClient } from '@/lib/supabase/server'
import type { Game } from '@/types'

const RACKET_COLUMNS = 'id, name, is_primary, string_type, string_name, tension, last_strung_at, target_games, target_days'
/** 한 번에 읽는 이력의 상한 — 줄 상태가 세는 레슨은 마지막 교체 뒤의 것뿐이다 */
const LOGS_MAX = 300

type RacketRow = {
    id: string; name: string; is_primary: boolean; string_type: string; string_name: string | null; tension: string | null
    last_strung_at: string; target_games: number; target_days: number
}

function toRacket(row: RacketRow): Racket {
    return {
        id: row.id, name: row.name, primary: row.is_primary,
        stringType: (STRING_TYPES as readonly string[]).includes(row.string_type) ? (row.string_type as StringType) : 'poly',
        stringName: row.string_name, tension: row.tension, lastStrungAt: row.last_strung_at,
        targetGames: row.target_games, targetDays: row.target_days,
    }
}

export const toUsageGames = (games: Game[]): UsageGame[] => games.map((g) => ({ playedAt: g.playedAt, matchType: g.matchType, scored: g.sets.length > 0 }))

/** 내 라켓(주력 먼저) + 이력(최근 순) — 둘 다 RLS가 본인 것만 준다(0143) */
export async function fetchRackets(): Promise<{ rackets: Racket[]; logs: RacketLog[] }> {
    const supabase = await createClient()
    const [racketRes, logRes] = await Promise.all([
        supabase.from('rackets').select(RACKET_COLUMNS).order('is_primary', { ascending: false }).order('created_at'),
        supabase.from('racket_usage_logs').select('id, racket_id, kind, game_delta, occurred_on').order('created_at', { ascending: false }).limit(LOGS_MAX),
    ])
    const rackets = (racketRes.data ?? []).map(toRacket)
    const names = new Map(rackets.map((r) => [r.id, r.name]))
    const logs = (logRes.data ?? []).map((l): RacketLog => ({
        id: l.id, racketId: l.racket_id, racketName: names.get(l.racket_id) ?? '', kind: l.kind === 'restring' ? 'restring' : 'lesson',
        gameDelta: Number(l.game_delta), occurredOn: l.occurred_on,
    }))
    return { rackets, logs }
}

export async function fetchRacket(racketId: string): Promise<Racket | null> {
    const supabase = await createClient()
    const { data } = await supabase.from('rackets').select(RACKET_COLUMNS).eq('id', racketId).maybeSingle()
    return data ? toRacket(data) : null
}

/** 라켓 화면의 재료 — 라켓 · 이력 · 내 경기 기록을 한 물결에 받아 줄 상태를 만든다 */
export async function fetchRacketViews(userId: string): Promise<{ views: RacketView[]; logs: RacketLog[] }> {
    const [{ rackets, logs }, games] = await Promise.all([fetchRackets(), fetchUserGamesRaw(userId)])
    return { views: buildRacketViews(rackets, toUsageGames(games), logs, todayIsoKst()), logs }
}
