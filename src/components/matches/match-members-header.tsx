import type { ReactNode } from 'react'

import { PayoutCopyButton } from '@/components/matches/settlement/payout-copy-button'
import { SettlementStartButton } from '@/components/matches/settlement/settlement-start-button'
import { TYPO } from '@/lib/design/tokens'
import { formatHeadcount, formatWon } from '@/lib/matches/fee'
import { formatSettlementTitle, type MemberSettlement } from '@/lib/matches/settlement'
import { formatPayoutHint } from '@/lib/profile/payout-account'
import { cn } from '@/lib/utils'

type Props = {
    matchId: string
    headcount: number
    capacity: number
    isHost: boolean
    settle: MemberSettlement | null
    /** 호스트의 사람 다루기([모집 마감]·[회원 초대]…) — 확정 전에만 온다 */
    hostTools?: ReactNode
}

/**
 * 「참가자 4/4명 · 정산 2/3명 · 1인당 12,000원」 + 오른쪽 버튼 줄.
 * 버튼은 왼쪽부터: [계좌 복사](참가 회원 · 정산 중) → 호스트의 정산 버튼 하나([정산 시작] → 시작 뒤 [금액 변경],
 * 확정된 매칭에서도 보인다 — 정산은 대개 경기 뒤다) → 호스트의 사람 다루기.
 */
export function MatchMembersHeader({ matchId, headcount, capacity, isHost, settle, hostTools }: Props) {
    const started = settle?.settlement ?? null
    return (
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={TYPO.h3}>
                참가자 {formatHeadcount(headcount, capacity)}
                {started && settle && <span className={cn(TYPO.body2, 'ml-2 inline-block')}>· {formatSettlementTitle(settle.summary, started.amount)}</span>}
            </h2>
            <div className="flex flex-wrap items-center justify-end gap-2">
                {started && settle?.open && (
                    <PayoutCopyButton matchId={matchId} amountText={formatWon(started.amount)} variant={settle.viewerDue ? 'solid' : 'outline'} />
                )}
                {isHost && settle && (
                    <SettlementStartButton
                        matchId={matchId} restart={!!started}
                        label={!started ? '정산 시작' : '금액 변경'}
                        initialAmount={started?.amount ?? settle.defaultAmount}
                        accountLine={settle.myAccount ? formatPayoutHint(settle.myAccount) : null}
                    />
                )}
                {hostTools}
            </div>
        </div>
    )
}
