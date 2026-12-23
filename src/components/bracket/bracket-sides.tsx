'use client'

import { ActionButton } from '@/components/common/action-button'
import { fieldClass } from '@/components/common/field-class'
import { autoSplit, autoSplitHint } from '@/lib/bracket/edit'
import { playersBySide } from '@/lib/bracket/players'
import { setDraft } from '@/lib/bracket/store'
import { typed } from '@/lib/bracket/text'
import { defaultSideNames, SIDE_NAME_MAX, type BracketSetup } from '@/lib/bracket/types'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/** 조 · 팀의 글자 — 명단 줄의 토글과 같은 글자다(A · B). 이름은 고칠 수 있어 토글에는 싣지 않는다 */
export const SIDE_LETTERS = ['A', 'B'] as const
export const SIDE_OPTIONS = SIDE_LETTERS.map((label, i) => ({ value: String(i), label }))

/**
 * 조 · 팀 나누기(조별 · 교류전) — 이름 둘과 [자동으로 나누기]. 사람마다의 A · B는 명단 줄에서 고른다.
 * 자동 나누기는 조별이면 실력 순으로 위 · 아래, 교류전이면 실력이 비슷한 두 팀이다(`lib/bracket/split.ts`).
 */
export function BracketSides({ setup }: { setup: BracketSetup }) {
    const unit = setup.mode === 'group' ? '조' : '팀'
    const counts = playersBySide(setup.players, setup.sideNames.length).map((list) => list.length)

    return (
        <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3">
            <div className="flex flex-wrap items-center gap-2">
                {setup.sideNames.map((name, side) => (
                    <label key={side} className="flex min-w-32 flex-1 items-center gap-2">
                        <span className={cn(TYPO.body2Strong, 'w-4 shrink-0 text-center')}>{SIDE_LETTERS[side]}</span>
                        <input
                            aria-label={`${SIDE_LETTERS[side]}${unit} 이름`} className={fieldClass({ size: 'md', className: 'px-2' })} autoComplete="off"
                            value={name} placeholder={defaultSideNames(setup.mode)[side]}
                            onChange={(e) => setDraft((prev) => ({ ...prev, sideNames: prev.sideNames.map((n, i) => (i === side ? typed(e.target.value, SIDE_NAME_MAX) : n)) }))}
                        />
                    </label>
                ))}
                <ActionButton size="sm" disabled={setup.players.length < 2} onClick={() => setDraft(autoSplit)}>자동으로 나누기</ActionButton>
            </div>
            <p className={cn(TYPO.caption, 'break-keep')}>
                A {counts[0]}명 · B {counts[1]}명 — 명단의 A · B로 한 명씩 옮기거나 자동으로 나눕니다. {autoSplitHint(setup)}
            </p>
        </div>
    )
}
