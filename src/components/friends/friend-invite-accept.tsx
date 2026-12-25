'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { FormError } from '@/components/common/form-error'
import { acceptFriendInviteAction } from '@/lib/actions/friends'
import { reachable } from '@/lib/feedback/reachable'
import { FRIENDS_PATH } from '@/lib/friends/friend'

/**
 * 초대 화면의 [친구 맺기] — 누르면 요청 · 승인 없이 바로 서로 친구가 되고 친구 화면으로 간다(링크의 주인에게 알림이 간다).
 * 거절(그 사이 꺼진 링크 · 친구 수 상한)은 그 자리의 한 줄로 말한다.
 */
export function FriendInviteAccept({ token }: { token: string }) {
    const router = useRouter()
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    function accept() {
        startTransition(async () => {
            const result = await reachable(() => acceptFriendInviteAction(token))
            if (result.error) return setError(result.error)
            router.push(FRIENDS_PATH)
        })
    }

    return (
        <div className="space-y-3">
            <ActionButton size="lg" variant="solid" disabled={isPending} aria-busy={isPending} onClick={accept}>
                {isPending ? '맺는 중...' : '친구 맺기'}
            </ActionButton>
            <FormError>{error}</FormError>
        </div>
    )
}
