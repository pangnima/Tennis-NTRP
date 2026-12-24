import { TierIcon } from '@/components/common/tier-icon'
import { TierStars } from '@/components/common/tier-stars'
import { NtrpExampleLines } from '@/components/guide/ntrp-example-lines'
import { BentoTile } from '@/components/landing/bento-tile'
import { TileLinks } from '@/components/common/tile-links'
import { TYPO } from '@/lib/design/tokens'
import { FIXTURE_NTRP } from '@/lib/guide/fixtures'
import { NAV_LABEL, STATS_PATH } from '@/lib/nav-items'
import { formatNtrp } from '@/lib/rating/display'
import { getTierProgress, rungOf, TIER_LABELS, TIER_TEXT } from '@/lib/rating/tier'
import { cn } from '@/lib/utils'

type Props = { enter?: 0 | 1 | 2 | 3 | 4; className?: string }

/**
 * NTRP 타일 — 핵심 가치 「NTRP가 경기 결과로 움직인다」를 앱의 실제 티어 아이콘과 **예시 변동 두 줄**(같은 6:4 승리도
 * 상대에 따라 다르게 오른다 — 엔진으로 계산한 값, `lib/guide/ntrp-example.ts`)로 보인다.
 * 숫자는 **예시**다(그렇게 적는다). 티어와 점수는 예시 NTRP 하나에서 파생한다 — 따로 적으면 서로 어긋난다.
 * 「통계」는 주소에 회원 id가 들어가 `/profile`(내 통계로 보내는 주소)을 가리킨다.
 */
export function RatingTile({ enter, className }: Props) {
    const { tier, rung, points } = getTierProgress(FIXTURE_NTRP, rungOf(FIXTURE_NTRP))
    return (
        <BentoTile enter={enter} className={cn('flex flex-col p-5 lg:p-6', className)}>
            <h2 className={TYPO.h4}>경기로 움직이는 NTRP</h2>
            <p className={cn(TYPO.body2Muted, 'mt-1.5 break-keep')}>
                가입 때 고른 NTRP는 출발점입니다. 게임마다 상대의 NTRP와 결과에 맞춰 다시 매겨지고, 승률·강약점과 티어 순위로 정리됩니다.
            </p>
            <TileLinks links={[{ href: STATS_PATH, label: NAV_LABEL.stats }, { href: '/ranking', label: NAV_LABEL.ranking }]} className="mt-1" />
            <div className="mt-auto space-y-3 pt-6">
                <div className="flex items-center gap-3">
                    <span aria-hidden className="shrink-0">
                        <TierIcon rung={rung} size={64} lazy />
                    </span>
                    <p className="flex min-w-0 flex-col">
                        <span className={cn(TYPO.h2, 'tabular-nums')}>
                            {TIER_LABELS[tier]} <TierStars rung={rung} size={16} className="align-middle" /> <span className={TIER_TEXT[tier]}>{points}P</span>
                        </span>
                        <span className={cn(TYPO.caption, 'tabular-nums')}>예시 · NTRP {formatNtrp(FIXTURE_NTRP, 2)}</span>
                    </p>
                </div>
                <NtrpExampleLines />
            </div>
        </BentoTile>
    )
}
