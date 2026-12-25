'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { Link } from '@/components/common/app-link'
import { ConfirmButton } from '@/components/common/confirm-button'
import { FriendGroupRenameDialog } from '@/components/friends/friend-group-rename-dialog'
import { useActionRun } from '@/components/matches/use-action-run'
import { deleteFriendGroupAction, reorderFriendGroupsAction } from '@/lib/actions/friends'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { deleteGroupConfirm, friendGroupHref, moveGroup, type FriendGroup } from '@/lib/friends/groups'
import { cn } from '@/lib/utils'

/**
 * 내 그룹 목록 — 줄마다 이름(누르면 그 그룹으로 거른 친구 목록) · 친구 수 │ [위로]·[아래로] · [이름 바꾸기] · [삭제].
 * 순서는 친구 탭의 칩과 매칭 초대의 그룹 칩이 그대로 따른다. 삭제는 한 번 묻는다(묶음만 지워지고 친구는 그대로).
 * 메뉴가 아니라 버튼이다 — 이 화면은 그룹을 다루는 일이 전부라 줄의 행동을 숨기지 않는다.
 */
export function FriendGroupList({ groups }: { groups: FriendGroup[] }) {
    const run = useActionRun()
    const [renaming, setRenaming] = useState<FriendGroup | null>(null)
    const [isPending, startTransition] = useTransition()
    const ids = groups.map((g) => g.id)

    function move(id: string, step: -1 | 1) {
        startTransition(async () => {
            const failed = await run(() => reorderFriendGroupsAction(moveGroup(ids, id, step)))
            if (failed) notify.info(failed)
        })
    }

    return (
        <>
            <ul aria-label="내 그룹" className={cn(CARD_BASE, 'divide-y divide-border')}>
                {groups.map((group, index) => (
                    <li key={group.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
                        {/* 좁은 화면에서는 이름이 한 줄을 다 쓰고 버튼 줄이 아래로 내려간다 — 버튼 넷 옆에서는 이름이 한 글자로 줄었다 */}
                        <span className="flex min-w-0 basis-full items-baseline gap-2 sm:flex-1 sm:basis-0">
                            <Link href={friendGroupHref(group.id)} className={cn(TYPO.body2Strong, 'min-w-0 truncate hover:underline')}>{group.name}</Link>
                            <span className={cn(TYPO.caption, 'shrink-0')}>{group.memberIds.length}명</span>
                        </span>
                        <span className="ml-auto inline-flex items-center gap-2">
                            <ActionButton size="sm" variant="ghost" disabled={isPending || index === 0} aria-label={`${group.name} 위로`} onClick={() => move(group.id, -1)}>위로</ActionButton>
                            <ActionButton size="sm" variant="ghost" disabled={isPending || index === groups.length - 1} aria-label={`${group.name} 아래로`} onClick={() => move(group.id, 1)}>아래로</ActionButton>
                            <ActionButton size="sm" aria-label={`${group.name} 이름 바꾸기`} onClick={() => setRenaming(group)}>이름 바꾸기</ActionButton>
                            <ConfirmButton
                                size="sm" variant="danger" ariaLabel={`${group.name} 삭제`} tone="destructive"
                                {...deleteGroupConfirm(group.name)} onConfirm={() => run(() => deleteFriendGroupAction(group.id))}
                            >
                                삭제
                            </ConfirmButton>
                        </span>
                    </li>
                ))}
            </ul>
            <FriendGroupRenameDialog group={renaming} taken={groups.filter((g) => g.id !== renaming?.id).map((g) => g.name)} onClose={() => setRenaming(null)} />
        </>
    )
}
