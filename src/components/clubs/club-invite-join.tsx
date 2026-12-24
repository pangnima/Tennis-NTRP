'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { FormError } from '@/components/common/form-error'
import { joinClubAction } from '@/lib/actions/clubs'
import { CLUBS_PATH, clubHref } from '@/lib/clubs/club'
import { reachable } from '@/lib/feedback/reachable'

/**
 * 초대 화면의 [가입하기] — 로그인한 회원이 누르면 신청 · 승인 없이 바로 클럽 회원이 되고 그 클럽으로 간다.
 * 거절(정원 · 내 클럽 수 상한 · 그 사이 꺼진 링크)은 그 자리의 한 줄로 말한다.
 */
export function ClubInviteJoin({ token }: { token: string }) {
    const router = useRouter()
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    function join() {
        startTransition(async () => {
            const result = await reachable(() => joinClubAction(token))
            if (result.error) return setError(result.error)
            router.push('clubId' in result && result.clubId ? clubHref(result.clubId) : CLUBS_PATH)
        })
    }

    return (
        <div className="space-y-3">
            <ActionButton size="lg" variant="solid" disabled={isPending} aria-busy={isPending} onClick={join}>
                {isPending ? '가입하는 중...' : '가입하기'}
            </ActionButton>
            <FormError>{error}</FormError>
        </div>
    )
}
