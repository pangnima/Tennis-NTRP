'use client'

import { PanelLeft } from 'lucide-react'
import { Link } from '@/components/common/app-link'

import { ActionButton } from '@/components/common/action-button'
import { BrandSymbol, BrandWordmark } from '@/components/common/brand-logo'
import { NavCreateLink } from '@/components/common/nav-create-link'
import { useNavPath } from '@/components/common/navigation-feedback'
import { useSidebar } from '@/components/common/sidebar-context'
import { SidebarNavRow } from '@/components/common/sidebar-nav-row'
import { buildSideItems, HOME_PATH, isNavItemActive, MESSAGES_PATH, NAV_LABEL, toolNavItems } from '@/lib/nav-items'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type SidebarProps = { userId?: string | null; /** 안 읽은 쪽지가 있다 — 「쪽지」 줄에 점(`ShellSidebar`가 받아 넘긴다) */ unreadMessages?: boolean }

/**
 * PC 사이드바(md 이상) — 모바일은 하단 탭(`MobileTabBar`)이 같은 메뉴를 맡는다.
 * 1280px 미만에서는 rail(아이콘 64px)만 자리를 차지하고, 펼치면 본문 위에 겹쳐 뜬다(RS-7 — 바깥 누름·Esc·화면 이동으로 닫힌다).
 * 맨 위에 버튼 둘(채움 「게임 기록하기」 · 테두리 「매칭 만들기」), 그 아래는 **메뉴 다섯**(홈 · 매칭 · 모임 · 내 기록 · 쪽지 — 12-25).
 * 그 아래 구분선 밑에 **「도구」 셋**(대진표 만들기 · 주간 리포트 · 사용 가이드 — 12-26, `toolNavItems`): rail에서도 아이콘 셋이 그대로 선다.
 * 테마 전환 · 로그아웃은 헤더의 아바타(내 허브)에 있다 — 사이드바 맨 아래 칸은 없다.
 */
export function Sidebar({ userId, unreadMessages = false }: SidebarProps) {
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
                        <SidebarNavRow key={item.href} item={item} active={isNavItemActive(item, pathname)} collapsed={collapsed} dot={unreadMessages && item.href === MESSAGES_PATH} />
                    ))}
                    {userId && (
                        <div role="group" aria-label={NAV_LABEL.tools} className={cn('mt-3 space-y-1 border-t pt-3', divider)}>
                            {!collapsed && <p aria-hidden className={cn(TYPO.caption, 'px-3 pb-1 whitespace-nowrap')}>{NAV_LABEL.tools}</p>}
                            {toolNavItems.map((item) => (
                                <SidebarNavRow key={item.href} item={item} active={isNavItemActive(item, pathname)} collapsed={collapsed} />
                            ))}
                        </div>
                    )}
                </nav>
            </aside>
        </div>
    )
}
