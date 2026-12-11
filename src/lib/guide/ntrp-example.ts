/**
 * 「NTRP가 경기로 움직인다」의 숫자 예시 — 랜딩 통계 타일·가이드 「NTRP가 움직이는 방식」이 함께 읽는다.
 * 값을 문구에 손으로 적지 않고 **실제 엔진**(`lib/rating/elo.ts`)으로 계산한다: 상수를 바꾸면 예시가 따라오고,
 * 테스트가 예시의 모양(강한 상대 > 약한 상대, 칸을 넘지 않음)을 지킨다.
 * 「나」는 랜딩의 예시 NTRP(`FIXTURE_NTRP`)이고 10게임을 넘긴 회원으로 친다(`K_BASE`).
 */
import { FIXTURE_NTRP } from '@/lib/guide/fixtures'
import { K_BASE } from '@/lib/rating/constants'
import { computeMatchDelta, marginFactor } from '@/lib/rating/elo'
import { formatNtrp } from '@/lib/rating/display'
import { getTierDelta, nextRung, rungOf, type RatingAt } from '@/lib/rating/tier'

export type NtrpExample = {
    /** 상대 NTRP */
    opp: number
    /** 내 스코어 : 상대 스코어 */
    score: readonly [number, number]
    /** 게임 전·후 — 값과 칸(예시의 「나」는 기록이 없어 값의 칸에서 출발한다) */
    before: RatingAt
    after: RatingAt
    /** 점수 변동(P) */
    pointDelta: number
}

function example(opp: number, mine: number, theirs: number): NtrpExample {
    const won = mine > theirs
    const margin = marginFactor([{ team1: mine, team2: theirs }], won ? 'team1' : mine < theirs ? 'team2' : 'draw')
    const delta = computeMatchDelta({ selfRating: FIXTURE_NTRP, oppRating: opp, selfScore: won ? 1 : mine < theirs ? 0 : 0.5, k: K_BASE, margin })
    const before: RatingAt = { rating: FIXTURE_NTRP, rung: rungOf(FIXTURE_NTRP) }
    const after: RatingAt = { rating: FIXTURE_NTRP + delta, rung: nextRung(before.rung, FIXTURE_NTRP + delta) }
    return { opp, score: [mine, theirs], before, after, pointDelta: getTierDelta(before, after).pointDelta }
}

/** 나보다 높은 상대를 6:4로 이겼을 때 */
export const NTRP_EXAMPLE_STRONG = example(3.3, 6, 4)
/** 나보다 낮은 상대를 같은 스코어로 이겼을 때 */
export const NTRP_EXAMPLE_WEAK = example(2.4, 6, 4)

/** 가이드 문장 — 「NTRP 2.84인 내가 3.3인 상대를 6:4로 이기면 점수가 25P 오르지만, 2.4인 상대를 같은 스코어로 이기면 9P만 오릅니다」 */
export function ntrpExampleSentence(): string {
    const s = NTRP_EXAMPLE_STRONG
    const w = NTRP_EXAMPLE_WEAK
    return `NTRP ${formatNtrp(s.before.rating, 2)}인 내가 ${formatNtrp(s.opp)}인 상대를 ${s.score[0]}:${s.score[1]}로 이기면 점수가 ${s.pointDelta}P 오르지만, ${formatNtrp(w.opp)}인 상대를 같은 스코어로 이기면 ${w.pointDelta}P만 오릅니다.`
}
