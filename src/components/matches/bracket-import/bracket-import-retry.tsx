'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { useNavigate } from '@/components/common/navigation-feedback'
import { importBracketAction } from '@/lib/actions/bracket-import'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { reachable } from '@/lib/feedback/reachable'
import type { ImportPlan } from '@/lib/matches/bracket-import'
import { cn } from '@/lib/utils'

type Props = { matchId: string; plan: ImportPlan; error: string }

/**
 * 매칭은 만들어졌는데 명단 · 대진을 다 넣지 못했을 때 — 폼 대신 선다. **매칭을 다시 만들지 않는다**(같은 매칭에 빠진 것만 이어 넣는다 —
 * 서버가 이미 들어간 이름과 게임을 건너뛴다). 저장소의 꾸러미는 매칭이 생길 때 지웠고, 다시 넣을 계획은 이 화면이 쥐고 있다.
 */
export function BracketImportRetry({ matchId, plan, error }: Props) {
    const navigate = useNavigate()
    const [isPending, startTransition] = useTransition()
    const [message, setMessage] = useState(error)
    const href = `/matches/${matchId}`

    function retry() {
        startTransition(async () => {
            const result = await reachable(() => importBracketAction(matchId, plan))
            if (result.error) return setMessage(result.error)
            navigate(href)
        })
    }

    return (
        <section aria-labelledby="bracket-import-retry-title" className={cn(CARD_BASE, 'space-y-3 p-4 sm:p-5')}>
            <h2 id="bracket-import-retry-title" className={TYPO.h4}>매칭은 만들어졌습니다</h2>
            <p className={cn(TYPO.body2Muted, 'break-keep')}>
                대진표의 명단 · 대진을 다 넣지 못했습니다. 다시 가져오면 빠진 것만 이어서 넣습니다. 이 화면을 떠나면 대진표에서 다시 시작해야 합니다.
            </p>
            <p role="alert" className="text-body2 text-destructive break-keep wrap-anywhere">{message}</p>
            <div className="flex flex-wrap gap-2">
                <ActionButton variant="solid" size="lg" onClick={retry} disabled={isPending}>{isPending ? '가져오는 중...' : '다시 가져오기'}</ActionButton>
                <ActionButton href={href} size="lg">매칭으로 가기</ActionButton>
            </div>
        </section>
    )
}
