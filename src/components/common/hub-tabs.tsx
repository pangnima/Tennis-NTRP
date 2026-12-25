import { Link } from '@/components/common/app-link'
import { TOUCH_Y } from '@/components/common/action-button-class'
import { groupHubTabs, NAV_LABEL, recordHubTabs, type HubTab } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

type HubTabsProps = { items: HubTab[]; activeKey: string; ariaLabel: string }

/**
 * **허브 탭** — 제목 자리에 나란히 서는 글자 탭(12-25 오너 결정). 메뉴의 한 칸(모임 · 내 기록)이 묶는 화면 셋을 오간다.
 *
 * 밑줄 탭(`LinkTabs`)이 아니다: 허브의 화면들은 저마다 밑줄 탭을 이미 한 줄 쓴다(내 클럽 │ 클럽 찾기 · 말머리 · 종목).
 * 같은 모양을 한 줄 더 얹으면 어느 쪽이 위인지 헷갈린다 — 그래서 **페이지 제목이 곧 탭**이다. 지금 화면은 굵은 기본색,
 * 나머지는 가는 보조색(글자색 두 단계 — 알파로 흐리지 않는다). 높이는 제목 한 줄 그대로라 화면이 아래로 밀리지 않는다.
 *
 * 하단 탭처럼 **`replace`로 옮긴다** — 허브 안에서 오가도 뒤로가기의 자리가 늘지 않고, 세 화면 모두가 그 칸의 뿌리다
 * (`NavItem.roots` · 뒤로가기 가드 `lib/pwa/exit-guard.ts`).
 * 굵기가 바뀌어도 칸의 폭이 흔들리지 않게 굵은 글자의 폭을 미리 잡아 둔다(`before:` — 보이지 않는 같은 글자).
 */
export function HubTabs({ items, activeKey, ariaLabel }: HubTabsProps) {
    return (
        <nav aria-label={ariaLabel} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 md:gap-x-5">
            {items.map((item) => {
                const active = item.key === activeKey
                return (
                    <Link
                        key={item.key}
                        href={item.href}
                        replace
                        aria-current={active ? 'page' : undefined}
                        data-label={item.label}
                        className={cn(HUB_TAB, TOUCH_Y, active ? 'font-bold text-foreground' : 'font-normal text-muted-foreground hover:text-foreground')}
                    >
                        {item.label}
                    </Link>
                )
            })}
        </nav>
    )
}

const HUB_TAB = 'inline-flex flex-col whitespace-nowrap text-h3 transition-colors before:invisible before:block before:h-0 before:overflow-hidden before:font-bold before:content-[attr(data-label)]'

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
