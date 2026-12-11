import { TierDeltaBadge } from '@/components/common/tier-delta-badge'
import { TYPO } from '@/lib/design/tokens'
import { NTRP_EXAMPLE_STRONG, NTRP_EXAMPLE_WEAK, type NtrpExample } from '@/lib/guide/ntrp-example'
import { formatNtrp } from '@/lib/rating/display'
import { cn } from '@/lib/utils'

function Line({ example }: { example: NtrpExample }) {
    return (
        <li className="flex items-center justify-between gap-3">
            <span className={TYPO.caption}>
                상대 NTRP <span className="text-foreground">{formatNtrp(example.opp)}</span> · {example.score[0]}:{example.score[1]} 승
            </span>
            <TierDeltaBadge before={example.before} after={example.after} />
        </li>
    )
}

/**
 * 「같은 6:4 승리도 상대에 따라 다르게 오른다」 두 줄 — 랜딩 통계 타일·가이드의 티어 조각이 함께 쓴다.
 * 값은 엔진으로 계산한 예시다(`lib/guide/ntrp-example.ts`).
 */
export function NtrpExampleLines({ className }: { className?: string }) {
    return (
        <ul className={cn('space-y-1 tabular-nums', className)}>
            <Line example={NTRP_EXAMPLE_STRONG} />
            <Line example={NTRP_EXAMPLE_WEAK} />
        </ul>
    )
}
