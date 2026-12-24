'use client'

import { PanelLeft } from 'lucide-react'
import { Link } from '@/components/common/app-link'

import { ActionButton } from '@/components/common/action-button'
import { BrandSymbol, BrandWordmark } from '@/components/common/brand-logo'
import { NavCreateLink } from '@/components/common/nav-create-link'
import { useNavPath } from '@/components/common/navigation-feedback'
import { useSidebar } from '@/components/common/sidebar-context'
import { SidebarNavRow } from '@/components/common/sidebar-nav-row'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { buildSideItems, HOME_PATH, isNavItemActive, utilityNavItems } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

type SidebarProps = { userId?: string | null }

/**
 * PC 사이드바(md 이상) — 모바일은 하단 탭(`MobileTabBar`)이 같은 메뉴를 맡는다.
 * 1280px 미만에서는 rail(아이콘 64px)만 자리를 차지하고, 펼치면 본문 위에 겹쳐 뜬다(RS-7 — 바깥 누름·Esc·화면 이동으로 닫힌다).
 * 맨 위에 버튼 둘(노란 「게임 기록하기」 · 테두리 「매칭 만들기」), 그 아래는 1뎁스 목록, 구분선 아래 보조 메뉴(사용 가이드 · 대진표 만들기 — `utilityNavItems`).
 */
export function Sidebar({ userId }: SidebarProps) {
    const pathname = useNavPath()
    const { collapsed, overlay, close } = useSidebar()
    const items = userId ? buildSideItems(userId) : []
    const divider = 'border-border-subtle'

    // 바깥 칸이 본문 옆의 자리를 잡고(겹쳐 뜰 때는 rail 폭 그대로), 안의 <aside>가 그 위에서 넓어진다
    return (
        <div className={cn('relative hidden shrink-0 transition-[width] duration-200 md:block', collapsed || overlay ? 'w-16' : 'w-60')}>
            {overlay && <div className="fixed inset-0 z-30" onClick={close} aria-hidden="true" />}
            <aside className={cn('absolute inset-y-0 left-0 z-40 flex flex-col border-r bg-card transition-[width] duration-200', divider, collapsed ? 'w-16' : 'w-60', overlay && 'shadow-lg')}>
                <div className={cn('h-14 flex items-center border-b transition-[padding] duration-200', divider, collapsed ? 'justify-center px-2' : 'px-5')}>
                    <Link href={userId ? HOME_PATH : '/'} className="flex items-center gap-2 min-w-0" aria-label="ntrp.me 홈">
                        <BrandSymbol className="size-6" />
                        <span className={cn('flex overflow-hidden transition-all duration-200', collapsed ? 'max-w-0 opacity-0' : 'max-w-40 opacity-100')}>
                            <BrandWordmark className="h-3.5" />
                        </span>
                    </Link>
                    {/* 겹쳐 뜰 때는 헤더의 접기 버튼이 이 판 밑에 깔린다 — 같은 버튼을 판의 머리에 하나(12-11) */}
                    {overlay && (
                        <ActionButton variant="ghost" size="md" square onClick={close} aria-label="사이드바 접기" className="ml-auto -mr-2">
                            <PanelLeft className="size-5" />
                        </ActionButton>
                    )}
                </div>

                <nav aria-label="사이드 메뉴" className={cn('relative flex-1 min-h-0 p-3 space-y-1', collapsed ? 'overflow-visible' : 'overflow-y-auto overflow-x-hidden')}>
                    {userId && <div className="mb-3"><NavCreateLink collapsed={collapsed} /></div>}
                    {items.map((item) => (
                        <SidebarNavRow key={item.href} item={item} active={isNavItemActive(item, pathname)} collapsed={collapsed} />
                    ))}
                    <div className={cn(items.length > 0 && cn('mt-2 border-t pt-2', divider))}>
                        {utilityNavItems.map((item) => (
                            <SidebarNavRow key={item.href} item={item} active={isNavItemActive(item, pathname)} collapsed={collapsed} />
                        ))}
                    </div>
                </nav>

                <div className={cn('border-t transition-[padding] duration-200', divider, collapsed ? 'p-2' : 'p-3')}>
                    <ThemeToggle collapsed={collapsed} />
                </div>
            </aside>
        </div>
    )
}
