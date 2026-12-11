import { TierIcon } from '@/components/common/tier-icon'
import { TierStars } from '@/components/common/tier-stars'
import { isProvisional } from '@/lib/rating/display'
import { getTierProgress, TIER_LABELS, TIER_TEXT } from '@/lib/rating/tier'
import { cn } from '@/lib/utils'

type Props = {
    rating: number
    /** 지키고 있는 칸 — 기록을 재생한 결과(`rung`)나 캐시(`cachedRung`) */
    rung: number
    /** 잠정 판정용 경기 수. provisional을 직접 넘기면 생략 가능. */
    matchesPlayed?: number
    /** 잠정 여부 직접 지정 (matchesPlayed보다 우선). */
    provisional?: boolean
    /** 아이콘 높이(px). 기본 28. */
    size?: number
    /** 계급 이름 노출 (기본 true). 조밀한 곳에서 false. */
    showLabel?: boolean
    /** 점수 `{points}P` 노출 (기본 true). */
    showPoints?: boolean
    /** 잠정 표시 (기본 true). 조밀한 곳에서 false. */
    showProvisional?: boolean
    className?: string
}

// 가로형 티어 엠블럼: [아이콘] 골드 2 84P — 통계의 추세 카드와 랭킹의 「티어 · 점수」 칸이 함께 쓴다. 아이콘으로 계급을 식별하고 이름·계급색 포인트를 병기.
export function TierEmblem({
    rating, rung, matchesPlayed, provisional, size = 28,
    showLabel = true, showPoints = true, showProvisional = true, className,
}: Props) {
    const { tier, label, points } = getTierProgress(rating, rung)
    const isProv = showProvisional && (provisional ?? (matchesPlayed !== undefined && isProvisional(matchesPlayed)))
    return (
        <span title={label} className={cn('inline-flex items-center gap-1.5', className)}>
            <TierIcon rung={rung} size={size} />
            {showLabel && <span className="whitespace-nowrap text-body2 font-medium text-foreground">{TIER_LABELS[tier]}</span>}
            <TierStars rung={rung} />
            {showPoints && (
                <span className={cn('text-caption font-mono tabular-nums font-semibold', TIER_TEXT[tier])}>{points}P</span>
            )}
            {isProv && <span className="text-micro text-spot">잠정</span>}
        </span>
    )
}
