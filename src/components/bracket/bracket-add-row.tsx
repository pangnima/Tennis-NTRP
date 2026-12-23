'use client'

import { useRef, useState, type KeyboardEvent } from 'react'

import { BracketNtrpInput } from '@/components/bracket/bracket-ntrp-input'
import { GENDER_OPTIONS } from '@/components/bracket/bracket-player-row'
import { SIDE_OPTIONS } from '@/components/bracket/bracket-sides'
import { ActionButton } from '@/components/common/action-button'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { SegmentedToggle } from '@/components/common/segmented-toggle'
import { addPlayers, looksLikeRoster, roomLeft } from '@/lib/bracket/edit'
import { setDraft } from '@/lib/bracket/store'
import { cleanName, typed } from '@/lib/bracket/text'
import { BRACKET_MAX_PLAYERS, NAME_MAX, type BracketGender, type BracketSetup } from '@/lib/bracket/types'

type Props = { setup: BracketSetup; showGender: boolean; showNtrp: boolean; sided: boolean; /** 이름 칸에 명단을 통째로 붙였다 — 붙여넣기 패널이 받는다 */ onPasteRoster: (text: string) => void }

/**
 * 한 명 넣기 — 이름을 적고 Enter(또는 [추가]). 넣은 뒤에도 이름 칸에 머물러 이어서 적는다.
 * 같은 이름은 받지 않는다(대진표와 문구에서 누가 누구인지 가를 수 없다).
 */
export function BracketAddRow({ setup, showGender, showNtrp, sided, onPasteRoster }: Props) {
    const [name, setName] = useState('')
    const [gender, setGender] = useState<BracketGender | 'none'>('none')
    const [ntrp, setNtrp] = useState<number | undefined>(undefined)
    const [side, setSide] = useState('0')
    /** 넣을 때마다 올린다 — NTRP 칸이 쥔 글자를 비운다 */
    const [added, setAdded] = useState(0)
    const [error, setError] = useState<string | null>(null)
    const nameRef = useRef<HTMLInputElement>(null)

    function add() {
        const cleaned = cleanName(name)
        if (!cleaned) return setError('이름을 적어 주세요.')
        if (roomLeft(setup) === 0) return setError(`명단은 ${BRACKET_MAX_PLAYERS}명까지 넣을 수 있습니다.`)
        if (setup.players.some((p) => cleanName(p.name) === cleaned)) return setError('같은 이름이 이미 있습니다. 「홍길동2」처럼 구분해 주세요.')
        const person = { name: cleaned, gender: showGender && gender !== 'none' ? gender : undefined, ntrp: showNtrp ? ntrp : undefined }
        setDraft((prev) => addPlayers(prev, [person], sided ? Number(side) : 0))
        setName('')
        setNtrp(undefined)
        setAdded((count) => count + 1)
        setError(null)
        nameRef.current?.focus()
    }

    function onEnter(e: KeyboardEvent<HTMLInputElement>) {
        // 한글 조합 중의 Enter는 글자를 확정하는 키다
        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
        e.preventDefault()
        add()
    }

    return (
        <div>
            <div className="flex flex-wrap items-center gap-2">
                <input
                    ref={nameRef} aria-label="추가할 이름" placeholder="이름" autoComplete="off" enterKeyHint="done" maxLength={NAME_MAX}
                    className={fieldClass({ size: 'md', className: 'min-w-28 flex-1 px-2' })}
                    value={name} onChange={(e) => setName(typed(e.target.value, NAME_MAX))} onKeyDown={onEnter}
                    onPaste={(e) => {
                        // [명단 붙여넣기]를 못 보고 이 칸에 통째로 붙이는 일이 잦다 — 20자에서 잘라 버리지 않고 패널로 넘긴다
                        const text = e.clipboardData.getData('text')
                        if (!looksLikeRoster(text)) return
                        e.preventDefault()
                        onPasteRoster(text)
                    }}
                />
                <ActionButton size="sm" className="order-2 @xl:order-3" onClick={add}>추가</ActionButton>
                {(showGender || showNtrp || sided) && (
                    <div className="order-3 flex basis-full items-center gap-2 @xl:order-2 @xl:basis-auto">
                        {showGender && <SegmentedToggle<BracketGender | 'none'> ariaLabel="추가할 사람의 성별" options={GENDER_OPTIONS} value={gender} onValueChange={(next) => setGender(next === gender ? 'none' : next)} />}
                        {showNtrp && <BracketNtrpInput key={added} label="추가할 사람의 NTRP" value={ntrp} onChange={setNtrp} />}
                        {sided && <SegmentedToggle ariaLabel="넣을 조 · 팀" options={SIDE_OPTIONS} value={side} onValueChange={setSide} />}
                    </div>
                )}
            </div>
            {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
        </div>
    )
}
