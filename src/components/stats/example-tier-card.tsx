import { TierIcon } from '@/components/common/tier-icon'
import { ProfileTierProgress } from '@/components/profile/profile-tier-progress'
import { formatTally } from '@/lib/design/outcome'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import type { SampleStats } from '@/lib/examples/sample-stats'
import { formatNtrp } from '@/lib/rating/display'
import { tierOfRung } from '@/lib/rating/tier'
import { cn } from '@/lib/utils'

/** 예시의 티어·점수 한 줄 — 방패 + 「NTRP 2.77 · 24게임 16승 8패」 + 티어 막대. 홈과 통계의 예시 패널이 함께 쓴다 */
export function ExampleTierCard({ sample, className }: { sample: SampleStats; className?: string }) {
    const { rating, rung, provisional } = sample.rating
    return (
        <div className={cn(CARD_BASE, 'flex items-center gap-4 p-4', className)}>
            <TierIcon tier={tierOfRung(rung)} size={64} />
            <div className="min-w-0 flex-1 space-y-2">
                <p className={cn(TYPO.body2, 'tabular-nums')}>NTRP {formatNtrp(rating, 2)} · {formatTally(sample.summary)}</p>
                <ProfileTierProgress rating={rating} rung={rung} provisional={provisional} />
            </div>
        </div>
    )
}
