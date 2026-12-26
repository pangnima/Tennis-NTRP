import { Link } from '@/components/common/app-link'
import { PRESS_HEIGHT, TOUCH_Y } from '@/components/common/action-button-class'
import { groupHubTabs, NAV_LABEL, recordHubTabs, type HubTab } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

type HubTabsProps = { items: HubTab[]; activeKey: string; ariaLabel: string }

/**
 * **허브 탭** — 메뉴의 한 칸(모임 · 내 기록)이 묶는 화면 셋을 오가는 **세그먼트 알약**(12-26 오너 결정. 12-25의 큰 글자 나열은
 * 제목인지 탭인지 읽히지 않았다). 회색 트랙 위에서 지금 화면만 카드 면으로 떠 있다.
 *
 * 화면 안의 밑줄 탭(`LinkTabs` — 내 클럽 │ 클럽 찾기 · 말머리 · 종목)과 모양이 달라 어느 쪽이 위 계층인지 갈린다:
 * 알약 = 화면을 옮긴다, 밑줄 = 이 화면 안을 가른다. 거르는 토글(`LinkSegments`)보다 한 단 크고 둥글며 테두리가 없다.
 * 페이지 제목(`<h1>`)은 읽는 기기에게만 남는다(`PageHeader`의 `tabs`) — 지금 탭의 이름이 곧 제목이다.
 *
 * 하단 탭처럼 **`replace`로 옮긴다** — 허브 안에서 오가도 뒤로가기의 자리가 늘지 않고, 세 화면 모두가 그 칸의 뿌리다
 * (`NavItem.roots` · 뒤로가기 가드 `lib/pwa/exit-guard.ts`). 보이는 높이는 32px, 손가락 누름 영역은 `TOUCH_Y`로 44px.
 */
export function HubTabs({ items, activeKey, ariaLabel }: HubTabsProps) {
    return (
        <nav aria-label={ariaLabel} className="inline-flex min-w-0 items-center gap-0.5 rounded-xl bg-secondary p-1">
            {items.map((item) => {
                const active = item.key === activeKey
                return (
                    <Link
                        key={item.key}
                        href={item.href}
                        replace
                        aria-current={active ? 'page' : undefined}
                        className={cn(HUB_TAB, PRESS_HEIGHT.sm, TOUCH_Y, active ? 'bg-card font-semibold text-foreground shadow-sm' : 'font-medium text-muted-foreground hover:text-foreground')}
                    >
                        {item.label}
                    </Link>
                )
            })}
        </nav>
    )
}

const HUB_TAB = 'inline-flex items-center rounded-lg px-3.5 text-body2 whitespace-nowrap transition-colors'

type GroupKey = 'clubs' | 'friends' | 'community'
type RecordKey = 'stats' | 'games' | 'ranking'

/** 모임 허브 — 클럽(스위치가 켜진 배포에서만) · 친구 · 커뮤니티 */
export function GroupTabs({ active }: { active: GroupKey }) {
    return <HubTabs items={groupHubTabs()} activeKey={active} ariaLabel={`${NAV_LABEL.group} 메뉴`} />
}

/** 내 기록 허브 — 통계 · 경기 결과 · 랭킹. **내 것에서만** 선다(남의 통계에는 두지 않는다) */
export function RecordHubTabs({ active, userId }: { active: RecordKey; userId: string }) {
    return <HubTabs items={recordHubTabs(userId)} activeKey={active} ariaLabel={`${NAV_LABEL.records} 메뉴`} />
}
