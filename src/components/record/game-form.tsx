'use client'

import { FORM_SPAN, FORM_TWO_COL } from '@/lib/design/tokens'
import { FieldToggle } from '@/components/common/field-toggle'
import { FormActions } from '@/components/common/form-actions'
import { FormSectionCard } from '@/components/common/form-section-card'
import { MatchEndField } from '@/components/matches/match-schedule-fields'
import { MatchMetaSection } from '@/components/personal-matches/form-sections/match-meta-section'
import { NotesSection } from '@/components/personal-matches/form-sections/notes-section'
import { RecordContextFold } from '@/components/record/record-context-fold'
import { RecordGameRows } from '@/components/record/record-game-rows'
import { RecordPoolField } from '@/components/record/record-pool-field'
import { useGameForm, type GameFormDefaults, type GameFormState } from '@/components/record/use-game-form'
import { MATCH_TYPE_LABELS, MATCH_TYPE_OPTIONS } from '@/lib/design/match-type-style'
import { sessionWhen } from '@/lib/games/list'
import { formatCourt } from '@/lib/matches/court'

type Props = { defaults: GameFormDefaults; recentCourtNames: string[] }

/** 접힌 자리 정보의 한 줄 — 폼의 지금 값으로 만든다(펼쳐서 고치면 요약도 따라 바뀐다) */
function contextSummary(s: GameFormState): string {
    const when = s.playedAt ? sessionWhen({ playedAt: s.playedAt, playedTime: s.playedTime || undefined, durationMinutes: Number(s.duration) || undefined }) : ''
    return [when, formatCourt(s.courtName.trim() || undefined, s.courtNo.trim() || undefined), MATCH_TYPE_LABELS[s.matchType], `참가자 ${s.pool.length}명`]
        .filter(Boolean).join(' · ')
}

/**
 * 경기 기록 폼 — 매칭 없이 친 경기를 **한 장**에 남긴다. 구성은 매칭 만들기와 같다:
 *   01 「경기 정보」 종목 → 날짜(2칸) │ 시작 │ 종료 → 표면 → 코트명 │ 코트 번호 → 메모(같은 `MatchMetaSection`)
 *   02 「누구와」 참가자 여러 명(나 + 회원 검색 + 비회원)   03 「게임」 매칭 상세의 게임 보드와 같은 줄(대진 + 스코어)
 * 줄 하나가 한 게임이다(0105 — 한 게임 = 스코어 하나). 저장하면 곧 전적·통계에 반영되고, 같은 날짜·시각·코트의 게임은
 * 경기 결과에서 한 묶음으로 보인다. 방 제목·코트 비용·인원·공개 범위는 매칭에만 있다.
 * **이어 적기**(`defaults.continued` — 오늘 적던 자리, 12-14): 01·02가 채워진 채 한 줄로 접히고(`RecordContextFold`) 「게임」이 바로 보인다.
 */
export function GameForm({ defaults, recentCourtNames }: Props) {
    const s = useGameForm(defaults)
    const context = (
        <>
            <FormSectionCard title="경기 정보" step="01" contentClassName="space-y-4">
                <FieldToggle label="종목" required options={MATCH_TYPE_OPTIONS} value={s.matchType} onChange={s.setMatchType} />
                <MatchMetaSection
                    playedAt={s.playedAt} onPlayedAtChange={s.setPlayedAt}
                    playedTime={s.playedTime} onPlayedTimeChange={s.setPlayedTime}
                    surface={s.surface} onSurfaceChange={s.setSurface}
                    courtName={s.courtName} onCourtNameChange={s.setCourtName}
                    recentCourtNames={recentCourtNames}
                    timeLabel="시작"
                    courtNo={{ value: s.courtNo, onChange: s.setCourtNo }}
                    scheduleExtra={<MatchEndField start={s.playedTime} duration={s.duration} onChange={s.setDuration} />}
                />
                <NotesSection notes={s.notes} onNotesChange={s.setNotes} label="메모" rows={3} placeholder="경기 관련 메모" />
            </FormSectionCard>

            <FormSectionCard title="누구와" step="02">
                <RecordPoolField s={s} viewerId={defaults.viewerId} viewerName={defaults.viewerName} />
            </FormSectionCard>
        </>
    )

    return (
        <form className={FORM_TWO_COL} onSubmit={(e) => { e.preventDefault(); s.submit() }}>
            {defaults.continued
                ? <RecordContextFold count={defaults.continued.count} summary={contextSummary(s)} className={FORM_SPAN}>{context}</RecordContextFold>
                : context}

            <FormSectionCard title="게임" step="03" className={FORM_SPAN}>
                <RecordGameRows s={s} />
            </FormSectionCard>

            {s.error && <p role="alert" className={`text-body2 text-destructive ${FORM_SPAN}`}>{s.error}</p>}
            <div className={FORM_SPAN}>
                <FormActions submitLabel="경기 저장" onCancel={s.cancel} isPending={s.isPending} />
            </div>
        </form>
    )
}
