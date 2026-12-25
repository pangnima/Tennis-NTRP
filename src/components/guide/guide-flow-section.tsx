import { TileLinks } from '@/components/common/tile-links'
import { GuidePreview } from '@/components/guide/guide-preview'
import { GuideText } from '@/components/guide/guide-text'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import type { GuideFlow } from '@/lib/guide/content'
import { cn } from '@/lib/utils'

/**
 * 가이드의 절 하나 — 제목 · 요약 한 줄 · 바로가기, 그 아래 단계 목록(번호 = 순서), 맨 아래 화면 조각(있으면).
 * 번호는 목록(`ol`)이 이미 말하므로 읽어 주지 않는다. 절 id가 목차의 앵커다(스크롤 그릇이 `<main>`이라 `scroll-mt-4`).
 */
export function GuideFlowSection({ flow }: { flow: GuideFlow }) {
    return (
        <section id={flow.id} aria-labelledby={`${flow.id}-title`} className={cn(CARD_BASE, 'scroll-mt-4 overflow-hidden')}>
            <div className="p-5 pb-2 lg:p-6 lg:pb-2">
                <h2 id={`${flow.id}-title`} className={TYPO.h3}>{flow.title}</h2>
                <p className={cn(TYPO.body2Muted, 'mt-1 break-keep')}>{flow.summary}</p>
                {flow.links && <TileLinks links={flow.links} className="mt-1" />}
            </div>
            <ol className="divide-y divide-border px-5 lg:px-6">
                {flow.steps.map((step, i) => (
                    <li key={step.title} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 py-4 sm:grid-cols-[1.75rem_8.5rem_minmax(0,1fr)] sm:gap-x-4">
                        <span aria-hidden className={cn(TYPO.h4, 'text-primary tabular-nums')}>{i + 1}</span>
                        <h3 className={cn(TYPO.bodyStrong, 'break-keep')}>{step.title}</h3>
                        <p className={cn(TYPO.body2, 'col-start-2 mt-1 leading-relaxed break-keep sm:col-start-3 sm:mt-0.5')}>
                            <GuideText text={step.body} />
                        </p>
                    </li>
                ))}
            </ol>
            {flow.preview && (
                <div className="border-t border-border bg-background px-5 pt-4 lg:px-6">
                    <GuidePreview kind={flow.preview} />
                </div>
            )}
        </section>
    )
}
