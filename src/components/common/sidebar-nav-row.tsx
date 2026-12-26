'use client'

import { usePathname } from 'next/navigation'

import { Link } from '@/components/common/app-link'
import { PRESS_HEIGHT } from '@/components/common/action-button-class'
import { UnreadDot } from '@/components/common/unread-dot'

import { navPrefetch, type NavItem } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

type SidebarNavRowProps = { item: NavItem; active: boolean; collapsed: boolean; /** 안 읽은 것이 있다는 점(「쪽지」 줄) — 숫자는 세지 않는다 */ dot?: boolean }

/**
 * 사이드바 메뉴 한 줄 — 접히면 아이콘만(라벨은 `aria-label`로, 마우스에는 `title` 툴팁으로도 — 뜻을 싣는 쪽은 `aria-label`이다).
 * 점은 아이콘의 오른쪽 위에 선다(접혀도 보인다).
 */
export function SidebarNavRow({ item, active, collapsed, dot = false }: SidebarNavRowProps) {
    const { href, label, icon: Icon } = item
    // 하단 탭과 같은 네 칸은 통째로 받아 둔다 — 지금 서 있는 화면만 빼고(`navPrefetch`)
    const pathname = usePathname()
    return (
        <Link
            href={href}
            prefetch={navPrefetch(item, pathname)}
            aria-current={active ? 'page' : undefined}
            aria-label={collapsed ? (dot ? `${label} · 안 읽은 쪽지 있음` : label) : undefined}
            title={collapsed ? label : undefined}
            className={cn(
                PRESS_HEIGHT.md, 'relative flex items-center rounded-md text-body2 font-medium transition-colors',
                collapsed ? 'gap-0 justify-center px-0 w-9 mx-auto' : 'gap-3 px-3',
                active ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
        >
            <span className="relative flex shrink-0">
                <Icon className="size-4" />
                {dot && <UnreadDot className="absolute -top-1 -right-1 size-2" />}
            </span>
            <span className={cn('overflow-hidden whitespace-nowrap transition-all duration-200', collapsed ? 'max-w-0 opacity-0' : 'max-w-40 opacity-100')}>
                {label}
                {dot && <span className="sr-only"> · 안 읽은 쪽지 있음</span>}
            </span>
        </Link>
    )
}
