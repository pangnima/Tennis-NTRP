'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Plus } from 'lucide-react'

import { PRESS_HEIGHT } from '@/components/common/action-button-class'
import { buildTabItems, isNavItemActive, RECORD_NEW_PATH } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

/**
 * 모바일 하단 탭 — 엄지가 닿는 자리에 다섯 갈래를 둔다(md 이상에서는 사이드바가 맡아 숨는다): 홈 · 매칭 · + · 기록 · 통계(12-14).
 * 가운데 「새 기록」만 **탭 줄 위로 솟은 노란 원**이다(글자 없이 +, 언제나 빈 기록 폼) — 눌러야 할 곳이 형태로 보이게 한다.
 * 양옆 네 탭은 아이콘 + 글자로 같은 모양. 넷째 「기록」은 치는 중이면 그 매칭의 보드·오늘 적던 자리로 바로 간다(`/record`).
 *
 * `fixed`가 아니다 — 셸의 세로 틀((main)/layout.tsx) 마지막 칸이라 브라우저 툴바와 무관하게 늘 바닥에 붙는다.
 * 탭 높이 56px + 홈 인디케이터 여백. 원(52px)은 12px 솟는다 — 본문이 그만큼 아래 여백을 둔다.
 */
export function MobileTabBar({ userId }: { userId: string }) {
    const pathname = usePathname()
    return (
        <nav
            aria-label="주 메뉴"
            className="relative z-10 grid shrink-0 grid-cols-5 border-t border-border-subtle bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
        >
            {buildTabItems(userId).map((item) => {
                const active = isNavItemActive(item, pathname)
                const current = active ? 'page' : undefined
                if (item.href === RECORD_NEW_PATH) {
                    return (
                        <Link key={item.href} href={item.href} aria-label={item.label} aria-current={current} className={cn(PRESS_HEIGHT.xl, 'flex items-center justify-center')}>
                            <span className="flex size-13 -translate-y-3 items-center justify-center rounded-full bg-spot-solid text-spot-foreground ring-4 ring-card">
                                <Plus className="size-6" aria-hidden />
                            </span>
                        </Link>
                    )
                }
                const Icon = item.icon
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={current}
                        className={cn(
                            PRESS_HEIGHT.xl, 'flex flex-col items-center justify-center gap-1 text-micro font-medium transition-colors',
                            active ? 'text-foreground' : 'text-muted-foreground',
                        )}
                    >
                        <Icon className="size-5" aria-hidden />
                        {item.tabLabel ?? item.label}
                    </Link>
                )
            })}
        </nav>
    )
}
