import type { LineupTeams } from '@/lib/games/lineup-core'

import { ROUND_MINUTES, type BracketGame, type BracketResult, type BracketRound } from './types'

/** 엔진의 게임 → 작성기의 게임(선수 id만 남긴다) */
export function toBracketGame(teams: LineupTeams, court: number, side?: number): BracketGame {
    const game: BracketGame = { court, team1: teams.team1.map((p) => p.key), team2: teams.team2.map((p) => p.key) }
    return side === undefined ? game : { ...game, side }
}

export const gamePlayers = (game: BracketGame) => [...game.team1, ...game.team2]

/** 순서 있는 게임 목록을 면 수만큼 끊어 라운드로 — 엔진은 연속된 N게임을 한 라운드로 짠다(`buildLineup`) */
export function chunkGames(games: readonly LineupTeams[], courts: number, opts: { side?: number; courtOffset?: number } = {}): BracketGame[][] {
    const size = Math.max(1, courts)
    const rounds: BracketGame[][] = []
    games.forEach((game, i) => {
        if (i % size === 0) rounds.push([])
        rounds[rounds.length - 1].push(toBracketGame(game, (opts.courtOffset ?? 0) + (i % size) + 1, opts.side))
    })
    return rounds
}

/** 라운드마다 쉬는 사람을 붙인다 — `participants` = 이 대진에 드는 사람(조별에서 대진이 안 나온 조는 뺀다) */
export function withResting(rounds: readonly BracketGame[][], participants: readonly string[]): BracketRound[] {
    return rounds.map((games) => {
        const playing = new Set(games.flatMap(gamePlayers))
        return { games, resting: participants.filter((id) => !playing.has(id)) }
    })
}

export type BracketSummary = {
    games: number
    rounds: number
    /** 어림 시간(분) — 라운드 × 30분 */
    minutes: number
    /** id → 출전 횟수 · 쉬는 횟수(대진에 드는 사람만) */
    plays: Record<string, number>
    rests: Record<string, number>
}

export function summarizeBracket(result: Pick<BracketResult, 'rounds'>): BracketSummary {
    const plays: Record<string, number> = {}
    const rests: Record<string, number> = {}
    let games = 0
    for (const round of result.rounds) {
        games += round.games.length
        for (const id of round.games.flatMap(gamePlayers)) plays[id] = (plays[id] ?? 0) + 1
        for (const id of round.resting) {
            rests[id] = (rests[id] ?? 0) + 1
            plays[id] ??= 0
        }
    }
    for (const id of Object.keys(plays)) rests[id] ??= 0
    return { games, rounds: result.rounds.length, minutes: result.rounds.length * ROUND_MINUTES, plays, rests }
}

/** 「3~4게임」 · 「4게임」 — 값이 하나면 범위로 적지 않는다 */
export function rangeText(values: readonly number[], unit: string): string {
    if (values.length === 0) return `0${unit}`
    const min = Math.min(...values)
    const max = Math.max(...values)
    return min === max ? `${min}${unit}` : `${min}~${max}${unit}`
}

/** 「약 2시간」 · 「약 1시간 30분」 · 「약 30분」 */
export function durationText(minutes: number): string {
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    if (hours === 0) return `약 ${rest}분`
    return rest === 0 ? `약 ${hours}시간` : `약 ${hours}시간 ${rest}분`
}

/** 사람들의 「1인당 3~4게임 · 휴식 0~1회」 — 공정성 요약의 재료 */
export function fairnessText(ids: readonly string[], summary: BracketSummary): string {
    const mine = ids.filter((id) => id in summary.plays)
    return `1인당 ${rangeText(mine.map((id) => summary.plays[id]), '게임')} · 휴식 ${rangeText(mine.map((id) => summary.rests[id]), '회')}`
}

/**
 * 같은 두 사람이 한 편이 된 횟수 가운데 가장 큰 값 — 복식만(단식이면 0). `ids` = 볼 사람들(조 · 팀마다 따로 본다).
 * 총무가 받는 첫 질문이 「왜 또 같은 사람이랑?」이다 — 엔진이 피한 결과를 숫자로 보여 준다.
 */
export function maxPartnerRepeat(result: Pick<BracketResult, 'rounds'>, ids?: readonly string[]): number {
    const only = ids ? new Set(ids) : null
    const counts = new Map<string, number>()
    for (const round of result.rounds) {
        for (const game of round.games) {
            for (const team of [game.team1, game.team2]) {
                if (team.length !== 2 || (only && !team.every((id) => only.has(id)))) continue
                const key = [...team].sort().join('+')
                counts.set(key, (counts.get(key) ?? 0) + 1)
            }
        }
    }
    return Math.max(0, ...counts.values())
}

/** 「같은 파트너 최대 2번」 · 한 번뿐이면 「파트너 중복 없음」 · 단식이면 빈 글자 */
export function partnerText(repeat: number): string {
    if (repeat === 0) return ''
    return repeat === 1 ? '파트너 중복 없음' : `같은 파트너 최대 ${repeat}번`
}

/** 같은 대진인가 — [다시 뽑기]가 실제로 다른 표를 냈는지 본다 */
export function bracketShape(result: Pick<BracketResult, 'rounds'>): string {
    return result.rounds.map((r) => r.games.map((g) => `${g.court}:${g.team1.join('+')}v${g.team2.join('+')}`).join(',')).join(';')
}
