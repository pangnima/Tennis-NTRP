import type { Racket, RacketLog } from '@/lib/rackets/racket'
import { daysSince, stringHealth, usedGames, type StringHealth, type UsageGame } from '@/lib/rackets/string-health'

/** 화면이 그리는 라켓 한 자루 — 라켓 + 지금의 줄 상태 */
export type RacketView = { racket: Racket; health: StringHealth }

/**
 * 라켓마다 줄 상태를 만든다 — **경기 기록은 주력 라켓에만** 더한다(어느 라켓으로 쳤는지는 묻지 않는다).
 * 나머지 라켓은 날짜와 그 라켓에 적은 레슨만으로 센다.
 */
export function buildRacketViews(rackets: Racket[], games: UsageGame[], logs: RacketLog[], today: string): RacketView[] {
    return rackets.map((racket) => {
        const mine = logs.filter((l) => l.racketId === racket.id)
        const used = usedGames(racket.lastStrungAt, games, mine, racket.primary)
        return { racket, health: stringHealth({ used, days: daysSince(racket.lastStrungAt, today), targetGames: racket.targetGames, targetDays: racket.targetDays }) }
    })
}

/** 홈 · 내 정보가 말할 라켓 — 주력 한 자루(없으면 null) */
export function primaryView(views: RacketView[]): RacketView | null {
    return views.find((v) => v.racket.primary) ?? null
}
