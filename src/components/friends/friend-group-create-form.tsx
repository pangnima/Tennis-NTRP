'use client'

import { useState, useTransition, type FormEvent } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { FIELD_LABEL, fieldClass } from '@/components/common/field-class'
import { FormError } from '@/components/common/form-error'
import { createFriendGroupAction } from '@/lib/actions/friends'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { FRIEND_GROUP_MAX, FRIEND_GROUP_NAME_MAX, groupCountLabel, groupNameError } from '@/lib/friends/groups'
import { cn } from '@/lib/utils'

/**
 * 그룹 만들기 — 이름 한 칸과 [그룹 만들기]. 20개까지이고 이름은 내 그룹 안에서 겹칠 수 없다(대소문자 무시).
 * 칸은 controlled다 — 서버가 거절해도 적던 이름이 남고, 만들어지면 비운다.
 */
export function FriendGroupCreateForm({ names }: { names: string[] }) {
    const [name, setName] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const full = names.length >= FRIEND_GROUP_MAX

    function submit(event: FormEvent) {
        event.preventDefault()
        const invalid = groupNameError(name, names)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const result = await reachable(() => createFriendGroupAction(name))
            if (result.error) return setError(result.error)
            setError(null)
            setName('')
            notify.success('그룹을 만들었습니다')
        })
    }

    return (
        <form onSubmit={submit} className={cn(CARD_BASE, 'space-y-3 p-5')}>
            <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="friend-group-name" className={cn(FIELD_LABEL, 'mb-0')}>새 그룹</label>
                <span className={TYPO.caption}>{groupCountLabel(names.length)}</span>
            </div>
            <div className="flex flex-wrap gap-2">
                <input
                    id="friend-group-name" value={name} maxLength={FRIEND_GROUP_NAME_MAX} disabled={full} autoComplete="off"
                    placeholder="예: 화요 모임" onChange={(e) => setName(e.target.value)} className={cn(fieldClass(), 'min-w-0 flex-1')}
                />
                <ActionButton type="submit" size="lg" variant="solid" disabled={full || isPending} aria-busy={isPending}>
                    {isPending ? '만드는 중...' : '그룹 만들기'}
                </ActionButton>
            </div>
            {full && <p className={cn(TYPO.caption, 'break-keep')}>그룹은 {FRIEND_GROUP_MAX}개까지 만들 수 있습니다. 쓰지 않는 그룹을 지우면 새로 만들 수 있습니다.</p>}
            <FormError>{error}</FormError>
        </form>
    )
}
