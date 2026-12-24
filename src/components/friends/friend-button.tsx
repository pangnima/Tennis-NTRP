'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import type { ActionSize } from '@/components/common/action-button-class'
import { ConfirmButton } from '@/components/common/confirm-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { cancelFriendRequestAction, removeFriendAction, requestFriendAction, respondFriendRequestAction } from '@/lib/actions/friends'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { requestedToast, unfriendConfirm, type FriendState } from '@/lib/friends/friend'
import { withHonorific } from '@/lib/profile/nickname'
import { cn } from '@/lib/utils'

type Props = { userId: string; name: string; state: FriendState; size?: ActionSize }

/**
 * 한 회원과의 친구 버튼(0144) — 사이에 따라 넷: [친구 요청] · [요청 취소] · [친구 맺기]·[거절] · [친구 해제].
 * 받은 요청에 답하는 버튼은 [친구 맺기]다 — 「수락」은 화면 · 가이드 · 알림에서 물러난 말이라(옛 초대 수락 단계) 쓰지 않는다.
 * 요청과 친구 맺기는 상대에게 알림이 가고, 취소 · 거절 · 해제는 알리지 않는다. 해제만 한 번 묻는다.
 * 남의 프로필 머리와 친구 화면의 줄이 함께 쓴다.
 */
export function FriendButton({ userId, name, state, size = 'sm' }: Props) {
    const run = useActionRun()
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)
    const who = withHonorific(name)

    function act(action: () => Promise<{ error: string | null }>, done?: string) {
        startTransition(async () => {
            const failed = await run(action)
            setError(failed)
            if (!failed && done) notify.success(done)
        })
    }

    function request() {
        startTransition(async () => {
            const result = await reachable(() => requestFriendAction(userId))
            setError(result.error)
            if (!result.error) notify.success(requestedToast('status' in result ? result.status : null))
        })
    }

    if (state === 'friends') {
        return (
            <ConfirmButton size={size} variant="outline" ariaLabel={`${who} 친구 해제`} {...unfriendConfirm(name)} onConfirm={() => run(() => removeFriendAction(userId))}>
                친구 해제
            </ConfirmButton>
        )
    }
    return (
        <span className="inline-flex flex-wrap items-center justify-end gap-2">
            {error && <span role="alert" className={cn(TYPO.caption, 'text-destructive')}>{error}</span>}
            {state === 'none' && (
                <ActionButton size={size} disabled={isPending} aria-busy={isPending} aria-label={`${who}에게 친구 요청`} onClick={request}>
                    {isPending ? '보내는 중...' : '친구 요청'}
                </ActionButton>
            )}
            {state === 'sent' && (
                <ActionButton size={size} variant="outline" disabled={isPending} aria-busy={isPending} aria-label={`${who}에게 보낸 친구 요청 취소`} onClick={() => act(() => cancelFriendRequestAction(userId))}>
                    요청 취소
                </ActionButton>
            )}
            {state === 'received' && (
                <>
                    <ActionButton size={size} disabled={isPending} aria-busy={isPending} aria-label={`${who}과 친구 맺기`} onClick={() => act(() => respondFriendRequestAction(userId, true), '친구가 됐습니다')}>
                        친구 맺기
                    </ActionButton>
                    <ActionButton size={size} variant="outline" disabled={isPending} aria-label={`${who}의 친구 요청 거절`} onClick={() => act(() => respondFriendRequestAction(userId, false))}>
                        거절
                    </ActionButton>
                </>
            )}
        </span>
    )
}
