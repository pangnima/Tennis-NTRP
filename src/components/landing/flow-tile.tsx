import { BentoTile } from '@/components/landing/bento-tile'
import { TYPO } from '@/lib/design/tokens'
import { GUIDE_OVERVIEW } from '@/lib/guide/content'
import { cn } from '@/lib/utils'

type Props = { enter?: 0 | 1 | 2 | 3 | 4; className?: string }

/**
 * 흐름 타일 — 네 단계를 차례대로 한 줄씩. 문구는 사용 가이드 첫 절과 같은 데이터(`lib/guide/content.ts`)를 읽는다.
 * 제목만 따로 둔다 — 가이드의 「NTRP.me 소개」는 랜딩(그 자체가 소개) 안에서는 겹쳐 읽힌다.
 * 번호는 순서가 곧 정보라서 단다(기록 → 반영 → 수정 → 통계). 목록(`ol`)이 순서를 말하므로 번호 글자는 읽어 주지 않는다.
 */
export function FlowTile({ enter, className }: Props) {
    return (
        <BentoTile enter={enter} className={cn('p-5 lg:p-8', className)}>
            <h2 className={TYPO.h4}>이렇게 씁니다</h2>
            <p className={cn(TYPO.body2Muted, 'mt-1.5 max-w-xl break-keep')}>{GUIDE_OVERVIEW.summary}</p>
            <ol className="mt-4 divide-y divide-border lg:mt-6">
                {GUIDE_OVERVIEW.steps.map((step, i) => (
                    <li
                        key={step.title}
                        className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 py-3.5 last:pb-0 lg:grid-cols-[1.75rem_9rem_minmax(0,1fr)] lg:gap-x-4"
                    >
                        <span aria-hidden className={cn(TYPO.h3, 'text-primary tabular-nums')}>{i + 1}</span>
                        <h3 className={cn(TYPO.bodyStrong, 'break-keep')}>{step.title}</h3>
                        <p className={cn(TYPO.body2Muted, 'col-start-2 break-keep lg:col-start-3')}>{step.body}</p>
                    </li>
                ))}
            </ol>
        </BentoTile>
    )
}
