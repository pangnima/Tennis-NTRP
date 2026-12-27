'use client'

import { Link } from '@/components/common/app-link'
import { usePathname } from 'next/navigation'

import { PRESS_HEIGHT } from '@/components/common/action-button-class'
import { useNavPath } from '@/components/common/navigation-feedback'
import { RecordTabButton, type LiveMatchSummary } from '@/components/common/record-tab'
import { buildTabItems, isNavItemActive, isNavItemRoot, navPrefetch, type NavItem } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

/**
 * 모바일 하단 탭 — 엄지가 닿는 자리에 다섯 갈래를 둔다(md 이상에서는 사이드바가 맡아 숨는다, 12-15):
 * **홈 · 매칭리스트 · 기록(가운데) · 커뮤니티 · 통계**.
 * 가운데만 **탭 줄 위로 솟은 노란 테니스공**이고 페이지가 아니라 시트를 연다(`RecordTabButton` — 글자 「기록」은 양옆과 같은 자리).
 * 양옆 네 탭은 아이콘 + 글자로 같은 모양이고, `whitespace-nowrap`이라 좁은 폭(360px = 한 칸 72px)에서도 두 줄로 접히지 않는다.
 *
 * `fixed`가 아니다 — 셸의 세로 틀((main)/layout.tsx) 마지막 칸이라 브라우저 툴바와 무관하게 늘 바닥에 붙는다.
 * 탭 높이 56px + 홈 인디케이터 여백. 원(48px)은 16px 솟는다 — 본문이 그만큼 아래 여백을 둔다.
 *
 * **탭은 히스토리를 쌓지 않는다**(`replace`, 12-15): 탭끼리 오가도 뒤로가기의 자리가 늘지 않고, 뒤로가기는
 * 내가 보던 화면(매칭 상세 등)에서 탭 뿌리로 돌아온다. 이미 그 탭의 뿌리에 서 있을 때 다시 누르면
 * 화면을 다시 그리지 않고 스크롤만 맨 위로 올린다(`scrollMainToTop` — 목록 끝에서 홈을 다시 눌러 처음으로).
 */
export function MobileTabBar({ userId, liveMatch }: { userId: string; liveMatch: LiveMatchSummary | null }) {
    const pathname = usePathname()
    // 강조는 누르는 순간 옮겨 간다(가는 중인 화면 기준, 12-17) — 스크롤만 올릴지는 지금 선 자리(pathname)로 정한다
    const navPath = useNavPath()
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
                const active = isNavItemActive(item, navPath)
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        replace
                        prefetch={navPrefetch(item, pathname)}
                        aria-current={active ? 'page' : undefined}
                        onClick={(event) => onTabClick(event, item, pathname)}
                        className={cn(
                            PRESS_HEIGHT.xl, 'flex min-w-0 flex-col items-center justify-center gap-1 text-caption font-medium transition-colors',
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

/**
 * 탭을 눌렀을 때의 갈림길. 스크롤을 올리는 것은 **이미 그 탭의 뿌리에 서 있을 때뿐**이고,
 * 하위 화면(매칭 상세 등)에 있다가 누르면 `replace`가 그대로 탭 뿌리로 데려간다(12-15).
 */
function onTabClick(event: React.MouseEvent<HTMLAnchorElement>, item: NavItem, pathname: string) {
    // 새 탭·새 창으로 열려는 누름(⌘·Ctrl·Shift·가운데 버튼)은 가로채지 않는다
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    if (!isNavItemRoot(item, pathname)) return
    event.preventDefault()
    scrollMainToTop()
}

/**
 * 셸이 스크롤하는 곳은 `<main>` 하나다(문서는 스크롤되지 않는다 — (main)/layout.tsx).
 * 하단 탭은 그 형제라 `closest('main')`으로 닿지 않아 문서에서 찾고, 좁은 화면 밖(인쇄·특이 브라우저)이면 창으로 물러선다.
 * 움직임을 줄여 달라고 한 사람에게는 부드러운 스크롤을 주지 않는다(`prefers-reduced-motion`).
 */
function scrollMainToTop() {
    const scroller = document.querySelector('main') ?? document.scrollingElement ?? window
    const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    scroller.scrollTo({ top: 0, behavior })
}
