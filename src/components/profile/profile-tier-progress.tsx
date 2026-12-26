import { TierIcon } from '@/components/common/tier-icon'
import { TierStars } from '@/components/common/tier-stars'
import { isProvisional } from '@/lib/rating/display'
import { getTierProgress, rungLabel, TIER_LABELS, TIER_TEXT } from '@/lib/rating/tier'
import { cn } from '@/lib/utils'

type Props = {
    rating: number
    /** 지키고 있는 칸 — 기록을 재생한 결과(`rung`) */
    rung: number
    /** 잠정 판정용 경기 수. provisional을 직접 넘기면 생략 가능. */
    matchesPlayed?: number
    /** 잠정 여부 직접 지정 (matchesPlayed보다 우선). */
    provisional?: boolean
}

/** 아이콘 + 칸 이름(「골드 3」) — 아래 줄이 가리키는 칸 */
function RungName({ rung }: { rung: number }) {
    return (
        <>
            <TierIcon rung={rung} size={16} />
            <span className="font-medium text-foreground">{rungLabel(rung)}</span>
        </>
    )
}

// 진척도 바: 칸 이름(「골드 2」) + 0~100P + 바 + 다음 단계까지 남은 P.
// 강등 완충 중(값이 칸의 하한 아래 — 점수는 0P에 선다)이면 아래 줄이 「강등까지 NP」로 바뀐다. 챌린저는 위가 열려 점수만.
export function ProfileTierProgress({ rating, rung, matchesPlayed, provisional }: Props) {
    const { tier, points, pointsToPromote, pointsToDemote, nextRung } = getTierProgress(rating, rung)
    const isProv = provisional ?? (matchesPlayed !== undefined && isProvisional(matchesPlayed))
    const top = nextRung === null

    return (
        <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-1.5">
                    <span className={cn('text-body font-bold', TIER_TEXT[tier])}>{TIER_LABELS[tier]}</span>
                    <TierStars rung={rung} size={14} />
                    {isProv && <span className="text-micro text-spot">잠정</span>}
                </span>
                <span className="text-body2 font-mono tabular-nums text-muted-foreground">
                    <span className={cn('font-semibold', TIER_TEXT[tier])}>{points}</span>{top ? ' P' : ' / 100 P'}
                </span>
            </div>

            {/* 채움은 **지금 티어의 색** — 위의 티어 이름 · 점수와 같은 색이다(12-26: 정보색 하늘이 골드 카드에서 혼자 떴다) */}
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                    className={cn('h-full rounded-full bg-current transition-all', TIER_TEXT[tier])}
                    style={{ width: `${top ? 100 : Math.max(points, 2)}%` }}
                />
            </div>

            {pointsToDemote !== null && rung > 0 ? (
                <p className="flex items-center gap-1 text-caption text-muted-foreground">
                    <RungName rung={rung - 1} />
                    강등까지 <span className="font-mono tabular-nums font-semibold text-foreground">{pointsToDemote}P</span>
                </p>
            ) : nextRung !== null && (
                <p className="flex items-center gap-1 text-caption text-muted-foreground">
                    다음 단계
                    <RungName rung={nextRung} />
                    까지 <span className="font-mono tabular-nums font-semibold text-foreground">{pointsToPromote}P</span>
                </p>
            )}
        </div>
    )
}
