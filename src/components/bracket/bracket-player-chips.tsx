'use client'

import { ActionButton } from '@/components/common/action-button'
import { playersBySide } from '@/lib/bracket/players'
import type { BracketSummary } from '@/lib/bracket/rounds'
import { isSided, type BracketSetup } from '@/lib/bracket/types'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = {
    setup: BracketSetup
    summary: BracketSummary
    nameOf: (id: string) => string
    picked: string | null
    onPick: (id: string | null) => void
}

/**
 * 「내 게임만 보기」 — 이름 칩을 누르면 그 사람의 게임 줄과 쉬는 라운드가 강조된다(다시 누르면 풀린다).
 * 단톡방에서 링크를 받은 사람이 스무 줄 가운데 제 줄을 찾는 손이다. 칩의 숫자는 그 사람의 게임 수 — 공정한지 한눈에 보인다.
 * 누르는 것은 버튼 하나(`ActionButton` sm — 손가락 누름 영역 44px)이고, 고른 이름만 「고른 것」 톤으로 바탕이 찬다(`aria-pressed`).
 * 조별 · 교류전은 조 · 팀마다 한 줄로 묶는다. 대진에서 빠진 사람(인원이 모자란 조)은 칩이 없다.
 */
export function BracketPlayerChips({ setup, summary, nameOf, picked, onPick }: Props) {
    const lists = isSided(setup.mode) ? playersBySide(setup.players, setup.sideNames.length) : [setup.players]
    const groups = lists.map((list, i) => ({ label: lists.length > 1 ? setup.sideNames[i] : null, list: list.filter((p) => p.id in summary.plays) }))

    return (
        <div className="space-y-2">
            <p className={cn(TYPO.label, 'break-keep')}>이름을 누르면 그 사람의 게임만 강조합니다</p>
            {groups.filter((group) => group.list.length > 0).map((group, i) => (
                <div key={i} className="flex flex-wrap items-center gap-1.5">
                    {group.label && <span className={cn(TYPO.captionStrong, 'mr-1 break-keep wrap-anywhere')}>{group.label}</span>}
                    {group.list.map((player) => {
                        const on = picked === player.id
                        return (
                            <ActionButton
                                key={player.id} size="sm" aria-pressed={on} onClick={() => onPick(on ? null : player.id)}
                                className={cn('max-w-full gap-1 px-2.5', on && 'border-selected-solid bg-selected-solid font-semibold text-selected-foreground hover:bg-selected-solid')}
                            >
                                <span className="truncate">{nameOf(player.id)}</span>
                                <span className={cn('tabular-nums', !on && 'text-muted-foreground')}>{summary.plays[player.id]}게임</span>
                            </ActionButton>
                        )
                    })}
                </div>
            ))}
            {/* live 영역은 늘 둔다 — 고를 때 함께 생기면 처음 고른 이름이 읽히지 않는다 */}
            <p aria-live="polite" className={cn(TYPO.body2, 'break-keep wrap-anywhere empty:hidden')}>
                {picked && <><strong className="font-semibold">{nameOf(picked)}</strong> — {summary.plays[picked]}게임 · 휴식 {summary.rests[picked]}회</>}
            </p>
        </div>
    )
}
