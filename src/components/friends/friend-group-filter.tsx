import { ActionButton } from '@/components/common/action-button'
import { TOUCH_Y } from '@/components/common/action-button-class'
import { Link } from '@/components/common/app-link'
import { chipClass } from '@/components/common/chip-class'
import { FRIEND_GROUPS_PATH, friendGroupHref, type FriendGroup } from '@/lib/friends/groups'
import { cn } from '@/lib/utils'

const CHIP = cn(chipClass({ size: 'sm' }), TOUCH_Y, 'max-w-full rounded-full transition-colors')
const CHIP_ON = 'border-selected/40 bg-selected/10 text-selected'
const CHIP_OFF = 'border-border text-foreground hover:border-input'

/**
 * 친구 탭의 그룹 필터(0158) — 칩 「전체 │ 그룹…」과 오른쪽 끝 [그룹 관리]. 주소(`?group=`)가 상태라 새로 고쳐도 남는다.
 * 그룹 이름은 내가 적은 글자이고 20개까지라 세그먼트 토글이 아니라 **줄바꿈되는 칩**이다. 칩의 숫자는 그 그룹에 든 친구 수.
 * 그룹이 없으면 칩 없이 [그룹 관리]만 선다(첫 그룹을 만들러 가는 길).
 */
export function FriendGroupFilter({ groups, activeId }: { groups: FriendGroup[]; activeId: string | null }) {
    const items = [{ id: null as string | null, name: '전체', count: null as number | null }, ...groups.map((g) => ({ id: g.id, name: g.name, count: g.memberIds.length }))]
    return (
        <div className="flex flex-wrap items-center gap-2">
            {groups.length > 0 && (
                <nav aria-label="친구 그룹으로 거르기" className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                    {items.map((item) => {
                        const active = item.id === activeId
                        return (
                            <Link key={item.id ?? 'all'} href={friendGroupHref(item.id)} aria-current={active ? 'true' : undefined} className={cn(CHIP, active ? CHIP_ON : CHIP_OFF)}>
                                <span className="truncate">{item.name}</span>
                                {item.count != null && <span className="shrink-0">{item.count}</span>}
                            </Link>
                        )
                    })}
                </nav>
            )}
            <ActionButton href={FRIEND_GROUPS_PATH} size="sm" className="ml-auto">그룹 관리</ActionButton>
        </div>
    )
}
