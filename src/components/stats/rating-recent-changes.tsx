import { TierDeltaBadge } from '@/components/common/tier-delta-badge'
import { TYPO } from '@/lib/design/tokens'
import { formatNtrp } from '@/lib/rating/display'
import type { PersonalRatingPoint } from '@/lib/rating/personal-rating'
import { getTierDelta } from '@/lib/rating/tier'
import { cn } from '@/lib/utils'

const SHOWN = 5

/**
 * 「NTRP 추세」 카드의 최근 게임 줄 — 어느 게임이 얼마나 움직였는지(최근 것 먼저). 상대 NTRP를 곁들여
 * 「강한 상대를 이기면 많이 오른다」가 숫자로 보이게 한다. 점수가 그대로인 게임은 「±0P」.
 */
export function RatingRecentChanges({ points }: { points: PersonalRatingPoint[] }) {
    const recent = points.slice(-SHOWN).reverse()
    return (
        <div className="max-w-sm space-y-1.5">
            <p className={TYPO.label}>최근 {recent.length}게임</p>
            <ul className="space-y-1 tabular-nums">
                {recent.map((p, i) => (
                    <li key={`${p.matchId}-${i}`} className="flex items-center justify-between gap-3">
                        <span className={TYPO.caption}>
                            {p.createdAt.slice(5, 10).replace('-', '.')} · 상대 NTRP <span className="text-foreground">{formatNtrp(p.oppRating, 2)}</span>
                        </span>
                        <TierDeltaBadge before={p.ratingBefore} after={p.ratingAfter} />
                        {sameTierPoints(p) && <span className={cn(TYPO.caption, 'font-mono')}>±0P</span>}
                    </li>
                ))}
            </ul>
        </div>
    )
}

/** `TierDeltaBadge`가 아무것도 그리지 않는 경우(같은 티어 · 점수 그대로) */
function sameTierPoints(p: PersonalRatingPoint): boolean {
    const d = getTierDelta(p.ratingBefore, p.ratingAfter)
    return !d.promoted && !d.demoted && d.pointDelta === 0
}
