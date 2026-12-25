'use client'

import { useState, useTransition } from 'react'

import { AppDialog } from '@/components/common/app-dialog'
import { fieldClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { FormError } from '@/components/common/form-error'
import { renameFriendGroupAction } from '@/lib/actions/friends'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { FRIEND_GROUP_NAME_MAX, groupNameError, type FriendGroup } from '@/lib/friends/groups'

type Props = {
    /** 이름을 바꿀 그룹 — null이면 닫혀 있다 */
    group: FriendGroup | null
    /** 내 다른 그룹의 이름 — 겹치면 저장 전에 말한다 */
    taken: string[]
    onClose: () => void
}

/** [이름 바꾸기] 팝업 — 칸 하나. 여는 손(목록의 줄)이 밖에 있어 열릴 때마다 그 그룹의 이름으로 채운다 */
export function FriendGroupRenameDialog({ group, taken, onClose }: Props) {
    const [name, setName] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    // 다른 그룹을 열 때 그 이름으로 — 렌더 중에 맞춘다(effect면 한 프레임 앞 그룹의 이름이 보인다)
    const [shownId, setShownId] = useState<string | null>(null)
    if ((group?.id ?? null) !== shownId) {
        setShownId(group?.id ?? null)
        setName(group?.name ?? '')
        setError(null)
    }

    function save() {
        if (!group) return
        const invalid = groupNameError(name, taken)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const result = await reachable(() => renameFriendGroupAction(group.id, name))
            if (result.error) return setError(result.error)
            notify.success('그룹 이름을 바꿨습니다')
            onClose()
        })
    }

    return (
        <AppDialog
            open={group !== null} onOpenChange={(open) => { if (!open) onClose() }} title="그룹 이름 바꾸기"
            footer={<FormActions submitLabel="저장" onSubmit={save} onCancel={onClose} isPending={isPending} />}
        >
            <input
                aria-label="그룹 이름" value={name} maxLength={FRIEND_GROUP_NAME_MAX} autoComplete="off" className={fieldClass()}
                onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) save() }}
            />
            <FormError>{error}</FormError>
        </AppDialog>
    )
}
