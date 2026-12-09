'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { BrandSymbol, BrandWordmark } from '@/components/common/brand-logo'
import { NavCreateLink } from '@/components/common/nav-create-link'
import { useSidebar } from '@/components/common/sidebar-context'
import { SidebarNavRow } from '@/components/common/sidebar-nav-row'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { buildSideItems, guideNavItem, HOME_PATH, isNavItemActive } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

type SidebarProps = { userId?: string | null }

/**
 * PC 사이드바(md 이상) — 모바일은 하단 탭(`MobileTabBar`)이 같은 메뉴를 맡는다.
 * 맨 위에 버튼 둘(노란 「게임 기록하기」 · 테두리 「매칭 만들기」), 그 아래는 1뎁스 목록, 구분선 아래 사용 가이드.
 */
export function Sidebar({ userId }: SidebarProps) {
    const pathname = usePathname()
    const { collapsed } = useSidebar()
    const items = userId ? buildSideItems(userId) : []
    const divider = 'border-border-subtle'

    return (
        <aside className={cn('hidden md:flex flex-col shrink-0 border-r bg-card transition-[width] duration-200', divider, collapsed ? 'w-16' : 'w-60')}>
            <div className={cn('h-14 flex items-center border-b transition-[padding] duration-200', divider, collapsed ? 'justify-center px-2' : 'px-5')}>
                <Link href={userId ? HOME_PATH : '/'} className="flex items-center gap-2 min-w-0" aria-label="ntrp.me 홈">
                    <BrandSymbol className="size-6" />
                    <span className={cn('flex overflow-hidden transition-all duration-200', collapsed ? 'max-w-0 opacity-0' : 'max-w-40 opacity-100')}>
                        <BrandWordmark className="h-3.5" />
                    </span>
                </Link>
            </div>

            <nav className={cn('flex-1 min-h-0 p-3 space-y-1', collapsed ? 'overflow-visible' : 'overflow-y-auto overflow-x-hidden')}>
                {userId && <div className="mb-3"><NavCreateLink collapsed={collapsed} /></div>}
                {items.map((item) => (
                    <SidebarNavRow key={item.href} item={item} active={isNavItemActive(item, pathname)} collapsed={collapsed} />
                ))}
                <div className={cn(items.length > 0 && cn('mt-2 border-t pt-2', divider))}>
                    <SidebarNavRow item={guideNavItem} active={isNavItemActive(guideNavItem, pathname)} collapsed={collapsed} />
                </div>
            </nav>

            <div className={cn('border-t transition-[padding] duration-200', divider, collapsed ? 'p-2' : 'p-3')}>
                <ThemeToggle collapsed={collapsed} />
            </div>
        </aside>
    )
}
