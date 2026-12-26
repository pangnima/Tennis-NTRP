'use client'

import { Field } from '@/components/common/field'
import { fieldClass } from '@/components/common/field-class'
import { FieldToggle } from '@/components/common/field-toggle'
import { NativeSelect } from '@/components/common/native-select'
import { withMode } from '@/lib/bracket/edit'
import { durationText, summarizeBracket } from '@/lib/bracket/rounds'
import { setDraft } from '@/lib/bracket/store'
import { typed } from '@/lib/bracket/text'
import {
    EVENT_HINT, EVENT_LABEL, EVENT_ORDER, MODE_HINT, MODE_LABEL, MODE_ORDER, TITLE_MAX, isSided,
    type BracketBasis, type BracketEvent, type BracketMode, type BracketResult, type BracketSetup,
} from '@/lib/bracket/types'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { COURT_OPTIONS, PER_PLAYER_OPTIONS } from '@/lib/games/lineup'
import { cn } from '@/lib/utils'

const MODES = MODE_ORDER.map((value) => ({ value, label: MODE_LABEL[value] }))
const EVENTS = EVENT_ORDER.map((value) => ({ value, label: EVENT_LABEL[value] }))
const COURTS = COURT_OPTIONS.map((count) => ({ value: String(count), label: `${count}면` }))
const BASES: { value: BracketBasis; label: string }[] = [{ value: 'ntrp', label: 'NTRP 균형' }, { value: 'random', label: '무작위' }]

/**
 * 대진 설정 — 모임 이름 · 방식 · 종목 · 코트 · 1인당 게임 수. 고르는 즉시 옆(아래)의 대진표가 바뀐다.
 * 게임 수는 **「1인당 N게임」 하나**로 받고 그 결과(총 게임 · 라운드 · 어림 시간)를 바로 아래에 말한다 — 총 라운드 수를 따로 받지 않는다.
 */
export function BracketOptions({ setup, result }: { setup: BracketSetup; result: BracketResult }) {
    const summary = summarizeBracket(result)
    const total = summary.games > 0
        ? `총 ${summary.games}게임 · ${summary.rounds}라운드 · ${durationText(summary.minutes)}`
        : '명단을 채우면 총 게임 수와 걸리는 시간을 알려 드립니다.'

    return (
        <section aria-labelledby="bracket-options-title" className={cn(CARD_BASE, 'space-y-4 p-4 sm:p-5')}>
            <h2 id="bracket-options-title" className={TYPO.h4}>대진 설정</h2>
            <Field id="bracket-title" label="모임 이름" optional>
                <input
                    id="bracket-title" className={fieldClass()} placeholder="예: 12월 정기모임" autoComplete="off"
                    value={setup.title} onChange={(e) => setDraft((prev) => ({ ...prev, title: typed(e.target.value, TITLE_MAX) }))}
                />
            </Field>
            <div>
                <FieldToggle<BracketMode>
                    label="방식" columns={2} options={MODES} value={setup.mode}
                    onChange={(mode) => setDraft((prev) => withMode(prev, mode))}
                />
                <p className={cn(TYPO.caption, 'mt-1.5 break-keep')}>{MODE_HINT[setup.mode]}</p>
            </div>
            {isSided(setup.mode) && (
                <FieldToggle<BracketBasis>
                    label={setup.mode === 'group' ? '조 안에서 짝 맞추기' : '팀 안에서 짝 맞추기'} options={BASES} value={setup.basis}
                    onChange={(basis) => setDraft((prev) => ({ ...prev, basis }))}
                />
            )}
            <div>
                <FieldToggle<BracketEvent>
                    label="종목" options={EVENTS} value={setup.event}
                    onChange={(event) => setDraft((prev) => ({ ...prev, event }))}
                />
                {EVENT_HINT[setup.event] && <p className={cn(TYPO.caption, 'mt-1.5 break-keep')}>{EVENT_HINT[setup.event]}</p>}
            </div>
            <FieldToggle
                label="코트" options={COURTS} value={String(setup.courts)}
                onChange={(courts) => setDraft((prev) => ({ ...prev, courts: Number(courts) }))}
            />
            <Field id="bracket-per-player" label="1인당 게임 수" message={total}>
                <NativeSelect
                    id="bracket-per-player" value={setup.perPlayer}
                    onChange={(e) => setDraft((prev) => ({ ...prev, perPlayer: Number(e.target.value) }))}
                >
                    {PER_PLAYER_OPTIONS.map((count) => <option key={count} value={count}>{count}게임</option>)}
                </NativeSelect>
            </Field>
        </section>
    )
}
