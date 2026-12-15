'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { PRESS_HEIGHT } from '@/components/common/action-button-class'
import { RecordTabButton, type LiveMatchSummary } from '@/components/common/record-tab'
import { buildTabItems, isNavItemActive } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

/**
 * 모바일 하단 탭 — 엄지가 닿는 자리에 다섯 갈래를 둔다(md 이상에서는 사이드바가 맡아 숨는다, 12-15):
 * **홈 · 매칭리스트 · 기록(가운데) · 커뮤니티 · 통계**.
 * 가운데만 **탭 줄 위로 솟은 노란 테니스공**이고 페이지가 아니라 시트를 연다(`RecordTabButton` — 글자 「기록」은 양옆과 같은 자리).
 * 양옆 네 탭은 아이콘 + 글자로 같은 모양이고, `whitespace-nowrap`이라 좁은 폭(360px = 한 칸 72px)에서도 두 줄로 접히지 않는다.
 *
 * `fixed`가 아니다 — 셸의 세로 틀((main)/layout.tsx) 마지막 칸이라 브라우저 툴바와 무관하게 늘 바닥에 붙는다.
 * 탭 높이 56px + 홈 인디케이터 여백. 원(48px)은 16px 솟는다 — 본문이 그만큼 아래 여백을 둔다.
 */
export function MobileTabBar({ userId, liveMatch }: { userId: string; liveMatch: LiveMatchSummary | null }) {
    const pathname = usePathname()
    return (
        <nav
            aria-label="주 메뉴"
            className="relative z-10 grid shrink-0 grid-cols-5 border-t border-border-subtle bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
        >
            {buildTabItems(userId).map((item) => {
                if (item.opensSheet) {
                    return <RecordTabButton key="record" label={item.tabLabel ?? item.label} liveMatch={liveMatch} />
                }
                const Icon = item.icon
                const active = isNavItemActive(item, pathname)
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                            PRESS_HEIGHT.xl, 'flex min-w-0 flex-col items-center justify-center gap-1 text-micro font-medium transition-colors',
                            active ? 'text-foreground' : 'text-muted-foreground',
                        )}
                    >
                        <Icon className="size-5 shrink-0" aria-hidden />
                        <span className="max-w-full truncate whitespace-nowrap">{item.tabLabel ?? item.label}</span>
                    </Link>
                )
            })}
        </nav>
    )
}
