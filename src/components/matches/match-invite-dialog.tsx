'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'

import { AppDialog } from '@/components/common/app-dialog'
import { fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { MemberMultiPicker } from '@/components/common/member-search/member-multi-picker'
import type { MemberPick } from '@/components/common/member-search/member-pick-chips'
import { RecentPartnersPicker } from '@/components/matches/recent-partners-picker'
import { addMatchMembersAction } from '@/lib/actions/matches'

/** 한 번에 초대하는 상한 */
const MAX_PICKS = 50

type Props = {
    matchId: string
    viewerId: string
    memberIds: string[]
    /** 최근 함께 친 회원(최근순) — 검색 위에 칩으로 선다. 없으면 그 줄이 없다 */
    recentPartners: MemberPick[]
    /** 내 친구(0144, 닉네임순) — 그 아래 한 줄. 없으면 그 줄이 없다 */
    friends: MemberPick[]
    /** 여닫기는 부르는 쪽이 쥔다 — 넓은 화면의 버튼과 좁은 화면의 「⋯ 관리」 메뉴가 같은 팝업을 연다 */
    open: boolean
    onOpenChange: (open: boolean) => void
}

/**
 * [회원 초대]의 팝업 — 「최근 함께 친 사람」 · 「친구」(0144)를 누르거나 검색해 여러 명을 고르면 바로 참가자가 된다(수락 단계 없음, 싫으면 본인이 나간다).
 * 고르는 길이 둘이어도 고른 사람은 `picks` 한 배열이다(상한 50명).
 * 여닫기를 밖에서 쥐는(controlled) 이유: 여는 손이 둘이다(넓은 화면의 버튼 · 좁은 화면의 「⋯ 관리」 메뉴).
 */
export function MatchInviteDialog({ matchId, viewerId, memberIds, recentPartners, friends, open, onOpenChange }: Props) {
    const [picks, setPicks] = useState<MemberPick[]>([])
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    // 다시 열 때 지난 오류를 지운다 — 여는 손이 밖에 있어 렌더 중에 맞춘다(effect면 한 프레임 낡은 오류가 보인다)
    const [wasOpen, setWasOpen] = useState(open)
    if (wasOpen !== open) {
        setWasOpen(open)
        if (open) setError(null)
    }

    function submit() {
        startTransition(async () => {
            const result = await reachable(() => addMatchMembersAction(matchId, picks.map((p) => p.userId)))
            if (result.error) return setError(result.error)
            setPicks([])
            onOpenChange(false)
        })
    }

    return (
        <AppDialog
            open={open} onOpenChange={onOpenChange} title="회원 초대" width="md"
            footer={
                <FormActions
                    submitLabel={picks.length > 0 ? `${picks.length}명 초대하기` : '초대하기'}
                    onSubmit={submit} onCancel={() => onOpenChange(false)} isPending={isPending}
                    pendingLabel="초대하는 중..." disabled={picks.length === 0}
                />
            }
        >
            <RecentPartnersPicker partners={recentPartners} picks={picks} onChange={setPicks} max={MAX_PICKS} disabledIds={memberIds} />
            <RecentPartnersPicker label="친구" partners={friends} picks={picks} onChange={setPicks} max={MAX_PICKS} disabledIds={memberIds} />
            <MemberMultiPicker selfUserId={viewerId} picks={picks} onChange={setPicks} max={MAX_PICKS} disabledIds={memberIds} picksLabel="초대할 회원" />
            {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
        </AppDialog>
    )
}
