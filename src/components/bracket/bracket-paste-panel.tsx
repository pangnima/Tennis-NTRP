'use client'

import { useMemo, useState } from 'react'

import { SIDE_OPTIONS } from '@/components/bracket/bracket-sides'
import { ActionButton } from '@/components/common/action-button'
import { fieldClass } from '@/components/common/field-class'
import { SegmentedToggle } from '@/components/common/segmented-toggle'
import { GenderChip } from '@/components/matches/person-cells'
import { addPlayers, roomLeft } from '@/lib/bracket/edit'
import { parseRoster, type RosterRow } from '@/lib/bracket/parse-roster'
import { setDraft } from '@/lib/bracket/store'
import { cleanName, ntrpText } from '@/lib/bracket/text'
import { BRACKET_MAX_PLAYERS, type BracketSetup } from '@/lib/bracket/types'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { cn } from '@/lib/utils'

const EXAMPLE = '홍길동 남 3.0\n김영희 여 2.5\n박철수, 이민수, 최지훈'
const SKIP_TEXT: Record<NonNullable<RosterRow['skip']>, string> = { duplicate: '이미 있는 이름', over: `${BRACKET_MAX_PLAYERS}명을 넘어 넣지 않습니다` }

/**
 * 명단 붙여넣기 — 단톡방의 참석 명단을 통째로 붙이면 **넣기 전에 어떻게 읽혔는지** 보여 준다(`parseRoster`).
 * 같은 이름과 상한을 넘는 사람은 표시하고 넣지 않는다. 틀리게 읽힌 줄은 넣은 뒤 명단에서 고친다.
 */
export function BracketPastePanel({ setup, sided, initialText = '', onClose }: { setup: BracketSetup; sided: boolean; /** 이름 칸에 붙인 글 */ initialText?: string; onClose: () => void }) {
    const [text, setText] = useState(initialText)
    const [side, setSide] = useState('0')
    const rows = useMemo(
        () => parseRoster(text, { taken: setup.players.map((p) => cleanName(p.name)), room: roomLeft(setup) }),
        [text, setup],
    )
    const fresh = rows.filter((row) => !row.skip)

    function add() {
        setDraft((prev) => addPlayers(prev, fresh, sided ? Number(side) : 0))
        notify.success(`${fresh.length}명을 명단에 넣었습니다`)
        onClose()
    }

    return (
        <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3">
            <label htmlFor="bracket-paste" className={cn(TYPO.body2Strong, 'block')}>붙여넣을 명단</label>
            <textarea
                id="bracket-paste" rows={5} placeholder={EXAMPLE} autoComplete="off" className={fieldClass({ multiline: true })}
                value={text} onChange={(e) => setText(e.target.value)}
            />
            <p className={cn(TYPO.caption, 'break-keep')}>
                한 줄에 한 명, 또는 쉼표로 여러 명. 이름 뒤에 성별(남 · 여)과 NTRP를 적으면 함께 읽습니다. 「1. 홍길동」의 번호는 걷어 냅니다.
            </p>
            {rows.length > 0 && (
                <ul aria-label="읽은 명단" className="relative max-h-56 divide-y divide-border overflow-y-auto rounded-md border border-border bg-card px-3">
                    {rows.map((row, i) => (
                        <li key={`${row.name}-${i}`} className="flex min-h-9 flex-wrap items-center gap-x-2 gap-y-0.5 py-1.5">
                            <span className={cn(row.skip ? TYPO.body2Muted : TYPO.body2Strong, 'min-w-0 break-keep wrap-anywhere')}>{row.name}</span>
                            <GenderChip gender={row.gender} />
                            {row.ntrp !== undefined && <span className={cn(TYPO.caption, 'tabular-nums')}>NTRP {ntrpText(row.ntrp)}</span>}
                            {row.ntrpIgnored && <span className={TYPO.caption}>NTRP는 1.0~7.0만 읽습니다</span>}
                            {row.skip && <span className={cn(TYPO.caption, 'ml-auto')}>{SKIP_TEXT[row.skip]}</span>}
                        </li>
                    ))}
                </ul>
            )}
            <div className="flex flex-wrap items-center gap-2">
                {sided && <SegmentedToggle ariaLabel="넣을 조 · 팀" options={SIDE_OPTIONS} value={side} onValueChange={setSide} />}
                <ActionButton size="sm" variant="solid" disabled={fresh.length === 0} onClick={add}>
                    {fresh.length > 0 ? `${fresh.length}명 추가` : '명단에 추가'}
                </ActionButton>
                <ActionButton size="sm" onClick={onClose}>닫기</ActionButton>
            </div>
        </div>
    )
}
