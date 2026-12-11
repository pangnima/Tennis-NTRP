import { getTierDelta, rungLabel, type RatingAt } from '@/lib/rating/tier'

type Props = {
    before?: RatingAt
    after?: RatingAt
    /** 칸이 바뀌었어도 움직인 점수로만 말한다 — 긴 구간의 누적 변동(시작 → 지금)처럼 바로 옆에 지금 칸 이름이 있는 자리 */
    pointsOnly?: boolean
}

// 게임 전/후(값 + 지키던 칸) → 점수 변동(▲17P / ▼17P) 또는 칸 변동(「▲골드 3 승급」 · 「▼골드 1 강등」) 인라인 표시.
// 점수는 실제로 움직인 양이다 — 강등 완충 중에 져도 줄어든 만큼 보인다. 변동이 없거나 값이 없으면 아무것도 렌더하지 않는다.
export function TierDeltaBadge({ before, after, pointsOnly = false }: Props) {
    if (!before || !after) return null
    const { toRung, pointDelta, promoted, demoted } = getTierDelta(before, after)

    if (!pointsOnly && (promoted || demoted)) {
        const up = promoted
        return (
            <span className={`text-micro font-medium shrink-0 whitespace-nowrap ${up ? 'text-win' : 'text-loss'}`}>
                {up ? '▲' : '▼'}{rungLabel(toRung)} {up ? '승급' : '강등'}
            </span>
        )
    }

    if (pointDelta === 0) return null
    const up = pointDelta > 0
    return (
        <span className={`text-micro font-mono shrink-0 ${up ? 'text-win' : 'text-loss'}`}>
            {up ? '▲' : '▼'}{Math.abs(pointDelta)}P
        </span>
    )
}
