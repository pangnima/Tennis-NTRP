'use client'

import { ActionButton } from '@/components/common/action-button'
import type { MemberPick } from '@/components/common/member-search/member-pick-chips'
import { TYPO } from '@/lib/design/tokens'
import { hasGroupCandidates, isGroupPicked, toggleGroupPicks, type FriendGroupPicks } from '@/lib/friends/groups'
import { cn } from '@/lib/utils'

type Props = {
    /** 친구가 든 내 그룹(순서대로) — 서버가 이름을 라벨로 바꿔 보낸다 */
    groups: FriendGroupPicks[]
    /** 검색 · 다른 칩으로 고른 사람과 **같은 배열** — 넣는 방법이 여럿이어도 고른 사람은 한 목록이다 */
    picks: MemberPick[]
    onChange: (picks: MemberPick[]) => void
    max: number
    /** 이미 이 매칭에 있는 회원 — 그룹을 눌러도 건너뛴다 */
    disabledIds?: string[]
}

/**
 * 매칭 초대의 「친구 그룹」 칩(0158) — 그룹을 누르면 그 그룹의 친구를 **한 번에** 고르고, 다시 누르면 한 번에 뺀다.
 * 이미 참가 중인 회원과 상한을 넘는 사람은 건너뛴다(`toggleGroupPicks`). 모양은 「최근 함께 친 사람」 칩과 같고 이름 뒤 숫자는 그 그룹의 친구 수다.
 * 차단하거나 친구를 해제한 회원은 DB가 그룹에서 빼 두어 여기 오지 않는다. 그룹이 없으면 아무것도 그리지 않는다.
 */
export function FriendGroupChips({ groups, picks, onChange, max, disabledIds = [] }: Props) {
    if (groups.length === 0) return null
    return (
        <div className="space-y-2">
            <p className={TYPO.caption}>친구 그룹</p>
            <ul className="flex flex-wrap gap-2">
                {groups.map((group) => {
                    const selected = isGroupPicked(picks, group.members, disabledIds)
                    const open = hasGroupCandidates(group.members, disabledIds)
                    return (
                        <li key={group.id} className="min-w-0 max-w-full">
                            <ActionButton
                                size="sm"
                                aria-pressed={selected}
                                aria-label={open ? `${group.name} 그룹 ${group.members.length}명` : `${group.name} 그룹 모두 이미 참가 중`}
                                disabled={!open || (!selected && picks.length >= max)}
                                onClick={() => onChange(toggleGroupPicks(picks, group.members, { disabledIds, max }))}
                                className={cn('max-w-full rounded-full border-selected/40 text-selected hover:bg-selected/10', selected && 'bg-selected/10')}
                            >
                                <span className="truncate">{group.name}</span>
                                <span className="shrink-0">{group.members.length}</span>
                            </ActionButton>
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}
