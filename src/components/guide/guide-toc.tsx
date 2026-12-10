import { chipClass, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

export type GuideTocItem = { id: string; title: string }

/**
 * 목차 — 넓은 화면은 왼쪽에 붙어 따라오는 세로 목록, 좁은 화면은 머리 아래 가로로 넘기는 칩 줄(같은 데이터).
 * 링크는 절의 앵커다(스크립트 없이 — 「지금 읽는 절」 강조는 두지 않는다).
 */
export function GuideToc({ items }: { items: readonly GuideTocItem[] }) {
    return (
        <nav aria-label="가이드 목차">
            <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
                {items.map((item) => (
                    <li key={item.id}>
                        <a href={`#${item.id}`} className={chipClass({ size: 'sm', className: cn(CHIP_NEUTRAL, 'bg-card hover:bg-secondary') })}>
                            {item.title}
                        </a>
                    </li>
                ))}
            </ul>
            <ul className="hidden border-l border-border lg:block">
                {items.map((item) => (
                    <li key={item.id}>
                        <a href={`#${item.id}`} className={cn(TYPO.body2Muted, '-ml-px flex min-h-9 items-center border-l border-transparent pl-4 hover:border-foreground hover:text-foreground')}>
                            {item.title}
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
    )
}
