import { cn } from '@/lib/utils'

export type GuideTocItem = { id: string; title: string }

/**
 * 목차 링크 하나의 두 모양 — **한 벌의 DOM**이 화면 폭에 따라 모양만 바꾼다(12-16).
 *   · 좁은 화면: 머리 아래 가로로 넘기는 칩 줄(`sm` 칩과 같은 높이 32px·테두리·둥글기 4)
 *   · 넓은 화면(`lg`): 왼쪽에 붙어 따라오는 세로 목록(줄 높이 36px·왼쪽 선)
 * 예전에는 두 벌을 각각 그려 `hidden`으로 가렸다 — 같은 앵커 12개가 HTML에 두 번 들어갔다(문서 무게·중복 id 링크).
 */
const ITEM = cn(
    'inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-sm border border-border bg-card px-3 text-caption text-foreground hover:bg-secondary',
    'lg:-ml-px lg:h-auto lg:min-h-9 lg:rounded-none lg:border-0 lg:border-l lg:border-transparent lg:bg-transparent lg:px-0 lg:pl-4 lg:text-muted-foreground lg:hover:border-foreground lg:hover:bg-transparent lg:hover:text-foreground',
)

/** 목차 — 스크립트 없는 앵커(「지금 읽는 절」 강조는 두지 않는다) */
export function GuideToc({ items }: { items: readonly GuideTocItem[] }) {
    return (
        <nav aria-label="가이드 목차">
            <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-l lg:border-border lg:px-0 lg:pb-0">
                {items.map((item) => (
                    <li key={item.id} className="shrink-0">
                        <a href={`#${item.id}`} className={ITEM}>{item.title}</a>
                    </li>
                ))}
            </ul>
        </nav>
    )
}
