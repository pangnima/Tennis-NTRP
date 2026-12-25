'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { ConfirmButton } from '@/components/common/confirm-button'
import { EnumSelect } from '@/components/common/enum-select'
import { Field } from '@/components/common/field'
import { FieldToggle } from '@/components/common/field-toggle'
import { FormActions } from '@/components/common/form-actions'
import { FormError } from '@/components/common/form-error'
import { FormSectionCard } from '@/components/common/form-section-card'
import { useNavigate } from '@/components/common/navigation-feedback'
import { MatchFeeFields } from '@/components/matches/match-fee-fields'
import { MatchEndField } from '@/components/matches/match-schedule-fields'
import { MatchTitleField } from '@/components/matches/match-title-field'
import { MatchMetaSection } from '@/components/personal-matches/form-sections/match-meta-section'
import { NotesSection } from '@/components/personal-matches/form-sections/notes-section'
import { deleteClubRecurringAction, saveClubRecurringAction } from '@/lib/actions/clubs'
import { clubHref } from '@/lib/clubs/club'
import { RECURRING_DELETE_CONFIRM, WEEKDAY_OPTIONS, recurringInputError, type ClubRecurringInput } from '@/lib/clubs/recurring'
import { MATCH_TYPE_OPTIONS } from '@/lib/design/match-type-style'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { defaultCapacity, parseAmount } from '@/lib/matches/fee'
import type { CourtSurface, MatchType } from '@/types'

/** 폼의 값 — 셀렉트 · 숫자 칸이 글자를 다뤄 글자로 든다(매칭 폼과 같다) */
export type ClubRecurringValues = {
    weekday: string
    startTime: string
    duration: string
    matchType: MatchType
    surface: CourtSurface | ''
    courtName: string
    courtNo: string
    capacity: string
    courtFee: string
    title: string
    notes: string
}

function toInput(v: ClubRecurringValues): ClubRecurringInput {
    return {
        weekday: v.weekday === '' ? Number.NaN : Number(v.weekday), startTime: v.startTime, durationMinutes: Number(v.duration), matchType: v.matchType,
        surface: v.surface as CourtSurface, courtName: v.courtName, courtNo: v.courtNo.trim() || null,
        capacity: parseAmount(v.capacity) ?? Number.NaN, courtFee: parseAmount(v.courtFee) ?? null, title: v.title, notes: v.notes.trim() || null,
    }
}

/**
 * 클럽 정기 모임(0160) — 매칭 만들기 폼과 같은 칸이고 **날짜 대신 요일**을 받는다. 저장해도 매칭은 생기지 않는다:
 * 클럽 화면의 [이번 주 매칭 만들기]가 이 값으로 매칭 만들기 폼을 채워 연다.
 * 이미 적어 둔 틀이면(`exists`) 아래에 [정기 모임 삭제]가 선다 — 이미 만든 매칭은 그대로다.
 */
export function ClubRecurringForm({ clubId, initial, recentCourtNames, exists }: { clubId: string; initial: ClubRecurringValues; recentCourtNames: string[]; exists: boolean }) {
    const router = useRouter()
    const navigate = useNavigate()
    const [v, setValues] = useState<ClubRecurringValues>(initial)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const set = <K extends keyof ClubRecurringValues>(key: K) => (value: ClubRecurringValues[K]) => { setValues((prev) => ({ ...prev, [key]: value })); setError(null) }
    // 종목을 바꾸면 인원이 그 종목의 기본값일 때만 따라간다(직접 고친 값은 둔다 — 매칭 폼과 같다)
    const setMatchType = (next: MatchType) => setValues((prev) => ({
        ...prev, matchType: next, capacity: prev.capacity === String(defaultCapacity(prev.matchType)) ? String(defaultCapacity(next)) : prev.capacity,
    }))
    const back = clubHref(clubId)

    function submit() {
        const input = toInput(v)
        const invalid = recurringInputError(input)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const result = await reachable(() => saveClubRecurringAction(clubId, input))
            if (result.error) return setError(result.error)
            notify.success('정기 모임을 저장했습니다')
            router.push(back)
        })
    }

    return (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); submit() }}>
            <FormSectionCard title="정기 모임" contentClassName="space-y-4">
                <FieldToggle label="종목" required options={MATCH_TYPE_OPTIONS} value={v.matchType} onChange={setMatchType} />
                <MatchMetaSection
                    playedAt="" onPlayedAtChange={() => undefined}
                    dateField={
                        <Field label="요일" required className="col-span-2">
                            <EnumSelect value={v.weekday} onValueChange={set('weekday')} options={WEEKDAY_OPTIONS} placeholder="요일 선택" ariaLabel="요일" />
                        </Field>
                    }
                    playedTime={v.startTime} onPlayedTimeChange={set('startTime')}
                    surface={v.surface} onSurfaceChange={set('surface')}
                    courtName={v.courtName} onCourtNameChange={set('courtName')}
                    recentCourtNames={recentCourtNames} timeLabel="시작" courtRequired
                    courtNo={{ value: v.courtNo, onChange: set('courtNo') }}
                    scheduleExtra={<MatchEndField start={v.startTime} duration={v.duration} onChange={set('duration')} />}
                />
                <MatchFeeFields fee={v.courtFee} onFeeChange={set('courtFee')} capacity={v.capacity} onCapacityChange={set('capacity')} />
                <MatchTitleField value={v.title} onChange={set('title')} />
                <NotesSection notes={v.notes} onNotesChange={set('notes')} label="메모" rows={3} placeholder="준비물·회비·주차 등 — 매칭을 만들 때 그대로 채워집니다" />
            </FormSectionCard>

            <FormError>{error}</FormError>
            <FormActions submitLabel="저장" pendingLabel="저장 중..." onCancel={() => navigate(back)} isPending={isPending} />
            {exists && (
                <div className="flex justify-end">
                    <ConfirmButton
                        size="sm" variant="ghost" tone="destructive" {...RECURRING_DELETE_CONFIRM} confirmLabel="정기 모임 삭제"
                        onConfirm={async () => {
                            const result = await deleteClubRecurringAction(clubId)
                            if (result.error) return result.error
                            notify.success('정기 모임을 지웠습니다')
                            router.push(back)
                            return null
                        }}
                    >
                        정기 모임 삭제
                    </ConfirmButton>
                </div>
            )}
        </form>
    )
}
