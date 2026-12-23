import type { WinLoss } from '@/lib/stats'
import type { PersonalMatch } from '@/types'

// ── 번들 구성 타입 ──────────────────────────────────────
// 관점 경기(게임 1건 = 스코어 하나 + winner) — `toPersonalMatches` 산출
export type BundleWithPersonal = { personalMatches: PersonalMatch[] }
export type BundleWithUserMap = { userMap: Map<string, { ntrp?: number }> }

export type { WinLoss }

export function emptyWL(): WinLoss {
    return { wins: 0, losses: 0, draws: 0, total: 0, winRate: 0 }
}

export type Outcome = 'win' | 'loss' | 'draw'

const OUTCOME_OF = { me: 'win', opponent: 'loss', draw: 'draw' } as const

/** 관점 경기의 `winner`(나/상대) → 집계가 세는 말(승/패/무). 바꾸는 곳은 여기 하나다 */
export function outcomeOf(pm: Pick<PersonalMatch, 'winner'>): Outcome {
    return OUTCOME_OF[pm.winner]
}

export function addOutcome(wl: WinLoss, o: Outcome) {
    wl.total++
    if (o === 'win') wl.wins++
    else if (o === 'loss') wl.losses++
    else wl.draws++
}

// ── 같은 날 경기의 순서 ──────────────────────────────────
// 하루에 여러 게임을 치면 `played_at`(날짜)만으로는 순서를 못 가른다. 시각(`played_time`, 없으면 ''),
// 저장 순서(`created_at`), 마지막으로 `id`까지 보는 한 벌로 정한다(form · 파트너 케미 · 맞대결 · 레이팅 재생 공용).
// ⚠ `id`는 랜덤 UUID라 **마지막** 키여야 한다 — 날짜가 같다는 이유로 id를 먼저 보면 그날 친 순서가 뒤집힌다.

type TimeOrder = Pick<PersonalMatch, 'playedAt' | 'playedTime' | 'createdAt' | 'id'>

/**
 * 시각 글자(ISO)의 앞뒤 — **코드 단위로** 견준다. `localeCompare`는 사전 규칙이라 「…03+00:00」(정각 초)을 「…03.5+00:00」보다 뒤에 둔다:
 * 같은 초에 저장한 게임의 순서가 뒤집혔다(드물지만 레이팅 재생 순서가 바뀐다, 12-24).
 */
export const compareStamp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** 과거 → 최신(레이팅 재생처럼 시간을 따라가는 자리) */
export function byPlayedOrder(a: TimeOrder, b: TimeOrder): number {
    return (
        a.playedAt.localeCompare(b.playedAt) ||
        (a.playedTime ?? '').localeCompare(b.playedTime ?? '') ||
        compareStamp(a.createdAt ?? '', b.createdAt ?? '') ||
        a.id.localeCompare(b.id)
    )
}

/** 최신 → 과거(최근 폼·전적처럼 거꾸로 읽는 자리) — 같은 규칙의 부호만 뒤집는다 */
export function byPlayedOrderDesc(a: TimeOrder, b: TimeOrder): number {
    return byPlayedOrder(b, a)
}
