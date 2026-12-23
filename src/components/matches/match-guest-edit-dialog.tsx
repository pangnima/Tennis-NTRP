'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { SegmentedToggle } from '@/components/common/segmented-toggle'
import { updateMatchGuestAction } from '@/lib/actions/matches'
import { MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { fixedGuestGender } from '@/lib/games/board'
import { withHonorific } from '@/lib/profile/nickname'
import type { MatchGuest } from '@/lib/queries/matches'
import { formatNtrp } from '@/lib/rating/display'
import { cn } from '@/lib/utils'
import type { MatchType } from '@/types'

const GENDER_OPTIONS = [{ value: 'male' as const, label: '남' }, { value: 'female' as const, label: '여' }]
const HAND_OPTIONS = [{ value: 'right' as const, label: '오른손' }, { value: 'left' as const, label: '왼손' }]

/**
 * 비회원 줄의 **[수정]**(0138, 오너 결정 12-23) — 호스트가 NTRP · 성별 · 주력손을 고친다. 참가자의 수정 요청은 매칭 댓글로 받는다.
 * **이름은 고치지 않는다**: 게임의 선수 키이자 정산 줄 · 전용 초대 링크의 열쇠다(틀렸으면 [빼기] 뒤 다시 넣는다).
 * 넣을 때와 같은 규칙 — 남복 = 남 · 여복 = 여로 성별이 잠긴다(`fixedGuestGender`).
 * 고치면 그 사람이 든 이 매칭의 게임(스코어가 들어간 것까지)에도 같은 값이 들어간다 — 설명 한 줄이 그렇게 말한다.
 */
export function MatchGuestEditButton({ guest, matchType }: { guest: MatchGuest; matchType: MatchType }) {
    const fixed = fixedGuestGender(matchType)
    const [open, setOpen] = useState(false)
    const [ntrp, setNtrp] = useState('')
    const [picked, setPicked] = useState<'male' | 'female'>('male')
    const [hand, setHand] = useState<'right' | 'left'>('right')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const gender = fixed ?? picked

    // 열 때마다 지금 명단의 값에서 시작한다(닫았다 다시 열면 적다 만 값이 남지 않는다)
    function show() {
        setNtrp(formatNtrp(guest.ntrp))
        setPicked(guest.gender ?? 'male')
        setHand(guest.hand ?? 'right')
        setError(null)
        setOpen(true)
    }

    function save() {
        const value = Number(ntrp)
        if (!Number.isFinite(value) || value < 1 || value > 7) return setError('NTRP는 1.0~7.0 사이로 적어 주세요.')
        startTransition(async () => {
            const result = await reachable(() => updateMatchGuestAction(guest.id, { ntrp: value, gender, hand }))
            if (result.error) return setError(result.error)
            setOpen(false)
            notify.success(`${withHonorific(guest.name)}의 정보를 고쳤습니다`)
        })
    }

    return (
        <>
            <ActionButton size="sm" aria-label={`${withHonorific(guest.name)} 정보 수정`} onClick={show}>수정</ActionButton>
            <AppDialog
                open={open} onOpenChange={setOpen} title={`${withHonorific(guest.name)} 정보 수정`}
                description="이 사람이 든 이 매칭의 게임에도 고친 값이 들어갑니다. 이름은 바꿀 수 없습니다."
                footer={<FormActions submitLabel="저장" pendingLabel="저장 중..." onSubmit={save} onCancel={() => setOpen(false)} isPending={isPending} />}
            >
                <div className="space-y-3">
                    <label className="block space-y-1.5">
                        <span className={TYPO.label}>NTRP</span>
                        <input inputMode="decimal" value={ntrp} onChange={(e) => { setNtrp(e.target.value); setError(null) }} className={fieldClass()} />
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                        <SegmentedToggle options={GENDER_OPTIONS} value={gender} onValueChange={setPicked} disabled={fixed !== null} ariaLabel="비회원 성별" />
                        <SegmentedToggle options={HAND_OPTIONS} value={hand} onValueChange={setHand} ariaLabel="비회원 주력손" />
                    </div>
                    {fixed && <p className={cn(TYPO.caption, 'break-keep')}>{MATCH_TYPE_LABELS[matchType]}이라 성별은 「{fixed === 'male' ? '남' : '여'}」로 정해져 있습니다.</p>}
                    {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
                </div>
            </AppDialog>
        </>
    )
}
