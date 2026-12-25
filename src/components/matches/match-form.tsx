'use client'

import { reachable } from '@/lib/feedback/reachable'
import { FORM_SPAN, FORM_TWO_COL } from '@/lib/design/tokens'
import { useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useNavigate } from '@/components/common/navigation-feedback'

import { fieldMessageClass } from '@/components/common/field-class'
import { FieldToggle } from '@/components/common/field-toggle'
import { FormActions } from '@/components/common/form-actions'
import { FormSectionCard } from '@/components/common/form-section-card'
import { MatchAccessField, type MatchAccessClub } from '@/components/matches/match-access-field'
import { MatchFeeFields } from '@/components/matches/match-fee-fields'
import { MatchInviteField } from '@/components/matches/match-invite-field'
import { MatchEndField, MatchStartWarning } from '@/components/matches/match-schedule-fields'
import { MatchTitleField } from '@/components/matches/match-title-field'
import { useMatchForm, type MatchFormValues } from '@/components/matches/use-match-form'
import { MatchMetaSection } from '@/components/personal-matches/form-sections/match-meta-section'
import { NotesSection } from '@/components/personal-matches/form-sections/notes-section'
import { createMatchAction, updateMatchAction, type MatchInput } from '@/lib/actions/matches'
import { clubHref } from '@/lib/clubs/club'
import type { FriendGroupPicks } from '@/lib/friends/groups'
import { MATCH_TYPE_OPTIONS } from '@/lib/design/match-type-style'
import type { MatchType } from '@/types'

type Props = {
    viewerId: string
    initial: MatchFormValues
    recentCourtNames: string[]
    /** 있으면 수정 화면 — typeLocked = 게임이 있어 종목을 바꿀 수 없다, wasPrivate = 지금 비공개(비밀번호는 바꿀 때만) */
    edit?: { matchId: string; typeLocked: boolean; wasPrivate: boolean }
    /** 있으면 대진표에서 가져오는 만들기(`/matches/new?from=bracket`) — `components/matches/bracket-import/` */
    importing?: MatchFormImport
    /** 있으면 클럽 매칭(0152) — 공개 범위가 「클럽 회원만 │ 전체 공개」. 만들기는 `initial.clubId`가 꼬리표를 싣는다 */
    club?: MatchAccessClub
    /** 만들기의 회원 초대 칸 위 「친구 그룹」 칩(0158) — 친구가 든 내 그룹. 없으면 그 줄이 없다 */
    friendGroups?: FriendGroupPicks[]
}

export type MatchFormImport = {
    /** 폼 맨 위의 「대진표에서 가져옴」 카드 — 정원 칸을 함께 본다(「명단에서 나」를 바꾸면 인원이 달라진다) */
    top: (form: { capacity: string; setCapacity: (value: string) => void }) => ReactNode
    /** 종목 선택지 — 대진의 자리 수와 같은 종목만 */
    typeOptions: { value: MatchType; label: string }[]
    /** 만들기 전에 — 막는 까닭(없으면 null). 만든 뒤에 막히면 빈 매칭이 남는다 */
    check: (input: MatchInput) => string | null
    /** 매칭을 만든 뒤 — `stay`면 매칭 화면으로 가지 않는다(가져오기가 실패해 다시 시도하는 화면이 선다) */
    afterCreate: (matchId: string, input: MatchInput) => Promise<'go' | 'stay'>
}

/**
 * 매칭 만들기 · 매칭 정보 수정 — 같은 폼이다. 스코어는 여기서 받지 않는다(매칭 안의 게임 보드에서 기록한다).
 * 「매칭 정보」: 종목 → 날짜(2칸) │ 시작 │ 종료 → 표면 → 코트명 │ 코트 번호 → 코트 비용 │ 인원 → **방 제목** → 메모(선택). 「누구와」: 공개 범위 → 회원 초대(친구 그룹 칩 + 검색).
 * 칸은 모두 칸 규칙(`field-class`, 44px). 이미 시작한 시각을 고르면 일정 줄 아래에 주의 한 줄(막지는 않는다) —
 * 수정 화면은 날짜·시각을 바꿨을 때만. 수정 화면에는 회원 초대가 없다(매칭 화면의 [회원 초대]가 맡는다).
 * 대진표에서 가져올 때도 회원 초대 칸이 없다 — 사람은 대진표의 명단에서 오고, 회원은 만든 뒤 초대 링크로 그 자리를 이어받는다.
 */
export function MatchForm({ viewerId, initial, recentCourtNames, edit, importing, club, friendGroups }: Props) {
    const router = useRouter()
    const navigate = useNavigate()
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)
    const { values: v, set, setMatchType, toInput } = useMatchForm(initial)
    const back = edit ? `/matches/${edit.matchId}` : initial.clubId ? clubHref(initial.clubId) : '/matches'
    const scheduleChanged = v.playedAt !== initial.playedAt || v.playedTime !== initial.playedTime

    function submit() {
        const input = toInput()
        const blocked = importing?.check(input) ?? null
        setError(blocked)
        if (blocked) return
        startTransition(async () => {
            const result = await reachable(() => (edit ? updateMatchAction(edit.matchId, input, edit.wasPrivate) : createMatchAction(input)))
            const id = edit ? edit.matchId : 'matchId' in result && typeof result.matchId === 'string' ? result.matchId : undefined
            if (result.error || !id) return setError(result.error ?? '저장하지 못했습니다.')
            if (importing && (await importing.afterCreate(id, input)) === 'stay') return
            // 액션이 지금 화면을 다시 그린다(`refresh()`) — 목적지는 동적 경로라 옮겨 갈 때 새로 받는다(12-17 3단계)
            router.push(`/matches/${id}`)
        })
    }

    return (
        <form className={FORM_TWO_COL} onSubmit={(e) => { e.preventDefault(); submit() }}>
            {importing && <div className={FORM_SPAN}>{importing.top({ capacity: v.capacity, setCapacity: set('capacity') })}</div>}
            <FormSectionCard title="매칭 정보" step="01" contentClassName="space-y-4">
                <div>
                    <FieldToggle label="종목" required options={importing?.typeOptions ?? MATCH_TYPE_OPTIONS} value={v.matchType} onChange={setMatchType} disabled={edit?.typeLocked} />
                    {edit?.typeLocked && <p className={fieldMessageClass()}>게임이 있는 매칭은 종목을 바꿀 수 없습니다(대진의 자리 수가 종목을 따릅니다).</p>}
                </div>
                <MatchMetaSection
                    playedAt={v.playedAt} onPlayedAtChange={set('playedAt')}
                    playedTime={v.playedTime} onPlayedTimeChange={set('playedTime')}
                    surface={v.surface} onSurfaceChange={set('surface')}
                    courtName={v.courtName} onCourtNameChange={set('courtName')}
                    recentCourtNames={recentCourtNames}
                    timeLabel="시작" courtRequired
                    courtNo={{ value: v.courtNo, onChange: set('courtNo') }}
                    scheduleExtra={<MatchEndField start={v.playedTime} duration={v.duration} onChange={set('duration')} />}
                    scheduleNote={<MatchStartWarning playedAt={v.playedAt} playedTime={v.playedTime} show={!edit || scheduleChanged} />}
                />
                <MatchFeeFields fee={v.courtFee} onFeeChange={set('courtFee')} capacity={v.capacity} onCapacityChange={set('capacity')} />
                <MatchTitleField value={v.title} onChange={set('title')} />
                <NotesSection
                    notes={v.notes} onNotesChange={set('notes')} label="메모" rows={3}
                    placeholder="준비물·회비·주차 등 — 매칭 화면 위쪽에 보입니다"
                />
            </FormSectionCard>

            <FormSectionCard title="누구와" step="02" contentClassName="space-y-4">
                <MatchAccessField
                    access={v.access} onAccessChange={set('access')} password={v.password} onPasswordChange={set('password')}
                    passwordOptional={!!edit?.wasPrivate} club={club}
                />
                {!edit && !importing && <MatchInviteField viewerId={viewerId} picks={v.invitees} onChange={set('invitees')} groups={friendGroups} />}
            </FormSectionCard>

            {error && <p role="alert" className={`text-body2 text-destructive ${FORM_SPAN}`}>{error}</p>}
            <div className={FORM_SPAN}>
                <FormActions
                    submitLabel={edit ? '저장' : '매칭 만들기'} pendingLabel={edit ? '저장 중...' : '만드는 중...'}
                    onCancel={() => navigate(back)} isPending={isPending}
                />
            </div>
        </form>
    )
}
