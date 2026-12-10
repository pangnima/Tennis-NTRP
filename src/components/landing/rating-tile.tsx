import { TierIcon } from '@/components/common/tier-icon'
import { BentoTile } from '@/components/landing/bento-tile'
import { TileLinks } from '@/components/landing/tile-links'
import { TYPO } from '@/lib/design/tokens'
import { FIXTURE_NTRP } from '@/lib/guide/fixtures'
import { NAV_LABEL, STATS_PATH } from '@/lib/nav-items'
import { formatNtrp } from '@/lib/rating/display'
import { getTierProgress, TIER_LABELS, TIER_TEXT } from '@/lib/rating/tier'
import { cn } from '@/lib/utils'

type Props = { enter?: 0 | 1 | 2 | 3 | 4; className?: string }

/**
 * 통계 타일 — 기록이 쌓여 돌아오는 것(티어 · 점수 · NTRP)을 앱의 실제 티어 아이콘으로 보인다.
 * 숫자는 **예시**다(그렇게 적는다). 티어와 점수는 예시 NTRP 하나에서 파생한다 — 따로 적으면 서로 어긋난다.
 * 「통계」는 주소에 회원 id가 들어가 `/profile`(내 통계로 보내는 주소)을 가리킨다.
 */
export function RatingTile({ enter, className }: Props) {
    const { tier, points } = getTierProgress(FIXTURE_NTRP)
    return (
        <BentoTile enter={enter} className={cn('flex flex-col p-5 lg:p-6', className)}>
            <h2 className={TYPO.h4}>통계 · NTRP · 랭킹</h2>
            <p className={cn(TYPO.body2Muted, 'mt-1.5 break-keep')}>
                기록이 「{NAV_LABEL.games}」에 쌓이고, 승률·강약점·맞대결과 티어 순위로 정리됩니다.
            </p>
            <TileLinks links={[{ href: STATS_PATH, label: NAV_LABEL.stats }, { href: '/ranking', label: NAV_LABEL.ranking }]} className="mt-1" />
            <div className="mt-auto flex items-center gap-3 pt-6">
                <span aria-hidden className="shrink-0">
                    <TierIcon tier={tier} size={64} />
                </span>
                <p className="flex min-w-0 flex-col">
                    <span className={cn(TYPO.h2, 'tabular-nums')}>
                        {TIER_LABELS[tier]} <span className={TIER_TEXT[tier]}>{points}P</span>
                    </span>
                    <span className={cn(TYPO.caption, 'tabular-nums')}>예시 · NTRP {formatNtrp(FIXTURE_NTRP, 2)}</span>
                </p>
            </div>
        </BentoTile>
    )
}
