'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { chipClass, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { useActionRun } from '@/components/matches/use-action-run'
import { joinClubMatchAction } from '@/lib/actions/matches'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 「클럽 회원만」 매칭의 입구(0152) — 클럽 회원은 [참가]를 누르면 **바로** 참가자가 된다(신청 · 승인 없음, 선착순).
 * 클럽에 들어올 때 이미 승인을 거쳤다. 정원이 찼거나 호스트가 모집을 마감했으면 「모집 마감」
 * (경기가 시작한 뒤에도 자리가 있으면 들어온다 — 비밀번호 · 초대 링크와 같다).
 */
export function MatchJoinButton({ matchId, closed }: { matchId: string; closed: boolean }) {
    const run = useActionRun()
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)

    if (closed) return <span className={cn(chipClass(), CHIP_NEUTRAL)}>모집 마감</span>

    return (
        <div className="flex flex-col items-end gap-1">
            <ActionButton
                size="md" variant="solid" disabled={isPending} aria-busy={isPending}
                onClick={() => startTransition(async () => setError(await run(() => joinClubMatchAction(matchId))))}
            >
                {isPending ? '참가하는 중...' : '참가'}
            </ActionButton>
            {error && <p role="alert" className={cn(TYPO.body2, 'text-destructive')}>{error}</p>}
        </div>
    )
}
