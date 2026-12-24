'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { CARD_GRID, CARD_HEAD_ACTION, CARD_WIDE, DataList, ROW_BOX, ROW_GRID, ROW_PAD } from '@/components/common/data-list'
import { NtrpTierCell, PersonCell } from '@/components/matches/person-cells'
import { useActionRun } from '@/components/matches/use-action-run'
import { decideClubApplicationAction } from '@/lib/actions/clubs'
import { TYPO } from '@/lib/design/tokens'
import type { ClubApplicant } from '@/lib/queries/clubs'
import { cn } from '@/lib/utils'

/** 표 모드의 열 — 신청자 │ NTRP·티어 │ 가입 인사 │ [승인][거절] */
const APPLY_COLS = '@4xl:grid-cols-[minmax(0,1fr)_8.5rem_minmax(0,1.5fr)_9rem]'
const APPLY_HEAD = { cols: APPLY_COLS, labels: ['신청자', 'NTRP · 티어', '가입 인사', ''] } as const
const ROW_ONLY = '@max-4xl:px-3 @max-4xl:py-3'

/**
 * 클럽장 · 운영진만 보는 「가입 신청」 — [승인](클럽 회원이 되고 본인에게 알림)·[거절](신청만 지운다 — 알리지 않는다).
 * 매칭의 참가 신청 목록과 같은 모양이다(`MatchApplicationList`). 정원이 차면 [승인]이 막히고 이유 한 줄이 선다.
 * 신청이 없으면 섹션을 그리지 않는다.
 */
export function ClubApplicationList({ clubId, applicants, full }: { clubId: string; applicants: ClubApplicant[]; full: boolean }) {
    const run = useActionRun()
    /** `${신청자 id}:approve|reject` — 그 줄의 어느 버튼이 도는 중인가 */
    const [busy, setBusy] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [, startTransition] = useTransition()
    if (applicants.length === 0) return null

    function decide(userId: string, approve: boolean) {
        setBusy(`${userId}:${approve ? 'approve' : 'reject'}`)
        startTransition(async () => {
            setError(await run(() => decideClubApplicationAction(clubId, userId, approve)))
            setBusy(null)
        })
    }

    return (
        <section className="space-y-3">
            <h2 className={TYPO.h3}>가입 신청 {applicants.length}명</h2>
            {full && <p className={cn(TYPO.body2Muted, 'break-keep')}>정원이 찼습니다 — 자리가 나면 승인할 수 있습니다. 거절은 지금도 됩니다.</p>}
            <DataList head={APPLY_HEAD} compact>
                {applicants.map((a) => {
                    const approving = busy === `${a.id}:approve`
                    const rejecting = busy === `${a.id}:reject`
                    const rowBusy = approving || rejecting
                    return (
                        <div key={a.id} className={cn(ROW_ONLY, CARD_GRID, ROW_GRID, ROW_PAD, ROW_BOX, APPLY_COLS)}>
                            <PersonCell person={a} />
                            <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 @4xl:contents', CARD_WIDE)}>
                                <NtrpTierCell person={a} />
                                <span className={cn(TYPO.body2, 'min-w-0 break-keep wrap-anywhere @4xl:truncate')}>{a.note ?? '-'}</span>
                            </div>
                            <div className={cn('flex gap-2 @4xl:justify-self-end', CARD_HEAD_ACTION)}>
                                <ActionButton size="sm" variant="solid" disabled={rowBusy || full} aria-busy={approving} onClick={() => decide(a.id, true)}>
                                    {approving ? '승인 중...' : '승인'}
                                </ActionButton>
                                <ActionButton size="sm" variant="danger" disabled={rowBusy} aria-busy={rejecting} onClick={() => decide(a.id, false)}>
                                    {rejecting ? '거절 중...' : '거절'}
                                </ActionButton>
                            </div>
                        </div>
                    )
                })}
            </DataList>
            {error && <p role="alert" className={cn(TYPO.body2, 'text-destructive')}>{error}</p>}
        </section>
    )
}
