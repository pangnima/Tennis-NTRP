'use client'

import { useState } from 'react'

import { BracketAddRow } from '@/components/bracket/bracket-add-row'
import { BracketPastePanel } from '@/components/bracket/bracket-paste-panel'
import { BracketPlayerRow } from '@/components/bracket/bracket-player-row'
import { BracketSides } from '@/components/bracket/bracket-sides'
import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { usesGender, usesNtrp } from '@/lib/bracket/players'
import { setDraft } from '@/lib/bracket/store'
import { BRACKET_MAX_PLAYERS, isSided, type BracketSetup } from '@/lib/bracket/types'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 명단 — 넣는 길은 둘(한 명씩 · 붙여넣기)이고 들어가는 곳은 이 목록 하나다.
 * 줄에 서는 칸은 방식 · 종목이 정한다: 성별은 혼복만, NTRP는 무작위가 아닐 때, A · B는 조별 · 교류전.
 * 카드가 컨테이너다 — 줄은 화면 폭이 아니라 **이 카드의 폭**을 보고 한 줄 · 두 줄을 정한다(넓은 화면의 두 단에서는 이 카드가 448px다).
 */
export function BracketRoster({ setup }: { setup: BracketSetup }) {
    const [pasting, setPasting] = useState(false)
    /** 이름 칸에 붙인 명단 — 패널이 이 글로 열린다 */
    const [pasted, setPasted] = useState('')
    const fields = { showGender: usesGender(setup.event), showNtrp: usesNtrp(setup.mode), sided: isSided(setup.mode) }
    const count = setup.players.length

    return (
        <section aria-labelledby="bracket-roster-title" className={cn(CARD_BASE, '@container space-y-3 p-4 sm:p-5')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="bracket-roster-title" className={TYPO.h4}>
                    명단 <span className={cn(TYPO.body2Muted, 'font-normal tabular-nums')}>{count}/{BRACKET_MAX_PLAYERS}명</span>
                </h2>
                <div className="flex items-center gap-2">
                    <ActionButton size="sm" aria-expanded={pasting} onClick={() => { setPasted(''); setPasting((open) => !open) }}>명단 붙여넣기</ActionButton>
                    {count > 0 && (
                        <ConfirmButton
                            size="sm" variant="ghost" tone="destructive" title="명단을 모두 지울까요?" confirmLabel="전체 지우기"
                            description={`명단의 ${count}명과 대진표가 사라집니다. 방식 · 종목 · 코트 설정은 그대로 둡니다.`}
                            onConfirm={async () => {
                                setDraft((prev) => ({ ...prev, players: [] }))
                                return null
                            }}
                        >
                            전체 지우기
                        </ConfirmButton>
                    )}
                </div>
            </div>
            {pasting && <BracketPastePanel key={pasted} setup={setup} sided={fields.sided} initialText={pasted} onClose={() => setPasting(false)} />}
            {fields.sided && <BracketSides setup={setup} />}
            <BracketAddRow setup={setup} {...fields} onPasteRoster={(text) => { setPasted(text); setPasting(true) }} />
            {count === 0 ? (
                <p className={cn(TYPO.body2Muted, 'break-keep')}>이름을 한 명씩 넣거나, 단톡방의 참석 명단을 통째로 붙여넣으세요.</p>
            ) : (
                <ul className="divide-y divide-border">
                    {setup.players.map((player, index) => <BracketPlayerRow key={player.id} player={player} index={index} {...fields} />)}
                </ul>
            )}
        </section>
    )
}
