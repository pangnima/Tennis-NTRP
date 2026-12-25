'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { FormActions } from '@/components/common/form-actions'
import { FormError } from '@/components/common/form-error'
import { setFriendGroupsAction } from '@/lib/actions/friends'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { FRIEND_GROUPS_PATH } from '@/lib/friends/groups'
import { withHonorific } from '@/lib/profile/nickname'
import { cn } from '@/lib/utils'

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    friendId: string
    name: string
    /** 내 그룹 전부(순서대로) */
    groups: { id: string; name: string }[]
    /** 이 친구가 지금 든 그룹 */
    groupIds: string[]
}

/**
 * 친구 줄 「⋯」의 [그룹 지정] 팝업 — 내 그룹 칩을 눌러 이 친구가 들 그룹을 통째로 정한다(한 친구가 여러 그룹에 든다).
 * 칩은 초대의 「고르기」와 같은 모양이다 — 고르기 전에는 테두리만, 고르면 바탕이 찬다(`aria-pressed`).
 * 그룹은 나만 보고, 넣고 빼는 것을 친구에게 알리지 않는다. 그룹이 하나도 없으면 그룹 관리 화면으로 가는 길만 둔다.
 */
export function FriendGroupsDialog({ open, onOpenChange, friendId, name, groups, groupIds }: Props) {
    const [picked, setPicked] = useState(groupIds)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    // 다시 열 때 지금의 소속으로 되돌린다 — 여는 손이 밖에 있어 렌더 중에 맞춘다(effect면 한 프레임 낡은 체크가 보인다)
    const [wasOpen, setWasOpen] = useState(open)
    if (wasOpen !== open) {
        setWasOpen(open)
        if (open) {
            setPicked(groupIds)
            setError(null)
        }
    }

    function toggle(id: string) {
        setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
    }

    function save() {
        startTransition(async () => {
            const result = await reachable(() => setFriendGroupsAction(friendId, picked))
            if (result.error) return setError(result.error)
            notify.success('그룹을 정했습니다')
            onOpenChange(false)
        })
    }

    const empty = groups.length === 0
    return (
        <AppDialog
            open={open} onOpenChange={onOpenChange} title="그룹 지정"
            description={`${withHonorific(name)}이 들 그룹을 고릅니다. 그룹은 나만 보고, 친구에게 알리지 않습니다.`}
            footer={!empty && <FormActions submitLabel="저장" onSubmit={save} onCancel={() => onOpenChange(false)} isPending={isPending} />}
        >
            {empty ? (
                <div className="space-y-3">
                    <p className={cn(TYPO.body2, 'break-keep')}>아직 그룹이 없습니다. 그룹을 먼저 만들어 주세요.</p>
                    <ActionButton href={FRIEND_GROUPS_PATH} size="lg" variant="solid">그룹 관리</ActionButton>
                </div>
            ) : (
                <ul aria-label="내 그룹" className="flex flex-wrap gap-2">
                    {groups.map((group) => {
                        const selected = picked.includes(group.id)
                        return (
                            <li key={group.id} className="min-w-0 max-w-full">
                                <ActionButton
                                    size="sm" aria-pressed={selected} onClick={() => toggle(group.id)}
                                    className={cn('max-w-full rounded-full border-selected/40 text-selected hover:bg-selected/10', selected && 'bg-selected/10')}
                                >
                                    <span className="truncate">{group.name}</span>
                                </ActionButton>
                            </li>
                        )
                    })}
                </ul>
            )}
            <FormError>{error}</FormError>
        </AppDialog>
    )
}
