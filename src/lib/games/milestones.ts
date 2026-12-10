/**
 * 막 시작한 회원의 **다음 목표** — 게임 수로 그때그때 센다(저장하는 상태가 아니다).
 *   · 5게임 미만 = 랭킹에 오르기까지 · 10게임 미만 = 티어의 「잠정」이 사라지기까지 · 그 뒤로는 없다
 */
import { PROVISIONAL_THRESHOLD } from '@/lib/rating/constants'

/** 랭킹에 오르는 게임 수 — DB `get_member_rankings(p_min_games)`에 그대로 넘긴다. 랭킹 화면·가이드 문구가 함께 읽는다 */
export const RANKING_MIN_GAMES = 5

export type Milestone = { kind: 'ranking' | 'provisional'; remaining: number }

export function nextMilestone(games: number): Milestone | null {
    if (games < RANKING_MIN_GAMES) return { kind: 'ranking', remaining: RANKING_MIN_GAMES - games }
    if (games < PROVISIONAL_THRESHOLD) return { kind: 'provisional', remaining: PROVISIONAL_THRESHOLD - games }
    return null
}

export function milestoneText(m: Milestone): string {
    return m.kind === 'ranking'
        ? `랭킹까지 ${m.remaining}게임 남았습니다`
        : `${m.remaining}게임 더 기록하면 티어의 「잠정」 표시가 사라집니다`
}

/** 랭킹 화면의 한 줄 — 그 탭(종목)의 게임 수로 센다. 이미 채웠으면 null */
export function rankingGapText(games: number): string | null {
    const remaining = RANKING_MIN_GAMES - games
    return remaining > 0 ? `${remaining}게임 더 기록하면 순위에 오릅니다` : null
}
