import { ChevronRight } from 'lucide-react'

import { GuideText } from '@/components/guide/guide-text'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import type { GuideFaq as Faq } from '@/lib/guide/content'
import { cn } from '@/lib/utils'

/**
 * 자주 묻는 질문 — 질문 한 줄씩, 누르면 답이 펼쳐진다. 네이티브 `<details>`라 스크립트 없이 열린다
 * (경기 결과의 「수정 기록」·메모와 같은 문법). 질문 줄은 누름 높이 44.
 */
export function GuideFaq({ id, title, items }: { id: string; title: string; items: readonly Faq[] }) {
    return (
        <section id={id} aria-labelledby={`${id}-title`} className={cn(CARD_BASE, 'scroll-mt-4')}>
            <h2 id={`${id}-title`} className={cn(TYPO.h3, 'p-5 pb-2 lg:p-6 lg:pb-2')}>{title}</h2>
            <ul className="divide-y divide-border px-5 pb-2 lg:px-6">
                {items.map((item) => (
                    <li key={item.q}>
                        <details className="group">
                            <summary className={cn(TYPO.bodyStrong, 'flex min-h-11 cursor-pointer list-none items-center gap-2 py-2 break-keep [&::-webkit-details-marker]:hidden')}>
                                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
                                {item.q}
                            </summary>
                            <p className={cn(TYPO.body2, 'pb-4 pl-6 leading-relaxed break-keep')}>
                                <GuideText text={item.a} />
                            </p>
                        </details>
                    </li>
                ))}
            </ul>
        </section>
    )
}
