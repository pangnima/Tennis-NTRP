'use client'

import type { MouseEvent } from 'react'

import { BracketNtrpInput } from '@/components/bracket/bracket-ntrp-input'
import { SIDE_OPTIONS } from '@/components/bracket/bracket-sides'
import { ActionButton } from '@/components/common/action-button'
import { fieldClass } from '@/components/common/field-class'
import { SegmentedToggle } from '@/components/common/segmented-toggle'
import { patchPlayer, removePlayer } from '@/lib/bracket/edit'
import { setDraft } from '@/lib/bracket/store'
import { shownName, typed } from '@/lib/bracket/text'
import { GENDER_LABEL, NAME_MAX, type BracketGender, type BracketPlayer } from '@/lib/bracket/types'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

export const GENDER_OPTIONS: { value: BracketGender; label: string }[] = [
    { value: 'male', label: GENDER_LABEL.male }, { value: 'female', label: GENDER_LABEL.female },
]

type Props = {
    player: BracketPlayer
    index: number
    /** 방식 · 종목이 쓰는 칸만 보인다 — 숨긴 칸의 값은 지우지 않는다(방식을 되돌리면 그대로 있다) */
    showGender: boolean
    showNtrp: boolean
    sided: boolean
}

/**
 * 명단의 한 줄 — 이름을 그 자리에서 고치고, 방식이 쓰는 칸(성별 · NTRP · 조)만 옆에 선다.
 * 카드가 좁으면 「번호 · 이름 · [빼기]」 아래 줄에 나머지 칸이 선다(`order` — 카드가 576px 이상이면 한 줄, 컨테이너 쿼리).
 * 이름을 고쳐도 대진은 그대로다(사람은 id로 센다).
 */
export function BracketPlayerRow({ player, index, showGender, showNtrp, sided }: Props) {
    const label = shownName(player.name)
    const patch = (change: Partial<Omit<BracketPlayer, 'id'>>) => setDraft((prev) => patchPlayer(prev, player.id, change))

    /** 뺀 뒤 초점을 잃지 않게 — 다음 줄(없으면 앞줄)의 [빼기]로, 마지막 한 명이었으면 이름 칸으로 옮긴다(키보드로 여러 명을 이어서 뺀다) */
    function remove(e: MouseEvent<HTMLButtonElement>) {
        const row = e.currentTarget.closest('li')
        const near = (row?.nextElementSibling ?? row?.previousElementSibling)?.querySelector<HTMLElement>('[data-remove]')
        const card = row?.closest('section')
        setDraft((prev) => removePlayer(prev, player.id))
        requestAnimationFrame(() => (near?.isConnected ? near : card?.querySelector<HTMLElement>('input[aria-label="추가할 이름"]'))?.focus())
    }

    return (
        <li className="flex flex-wrap items-center gap-2 py-2">
            <span aria-hidden className={cn(TYPO.caption, 'w-5 shrink-0 text-right tabular-nums')}>{index + 1}</span>
            <input
                aria-label={`${index + 1}번 이름`} placeholder="이름" autoComplete="off" maxLength={NAME_MAX}
                className={fieldClass({ size: 'md', className: 'min-w-24 flex-1 px-2' })}
                value={player.name} onChange={(e) => patch({ name: typed(e.target.value, NAME_MAX) })}
            />
            <ActionButton size="sm" variant="danger" aria-label={`${label} 빼기`} data-remove className="order-2 @xl:order-3" onClick={remove}>
                빼기
            </ActionButton>
            {(showGender || showNtrp || sided) && (
                <div className="order-3 flex basis-full items-center gap-2 pl-7 @xl:order-2 @xl:basis-auto @xl:pl-0">
                    {showGender && (
                        <SegmentedToggle<BracketGender | 'none'>
                            ariaLabel={`${label} 성별`} options={GENDER_OPTIONS} value={player.gender ?? 'none'}
                            // 고른 것을 다시 누르면 비운다(잘못 고른 성별을 되돌릴 길)
                            onValueChange={(gender) => patch({ gender: gender === 'none' || gender === player.gender ? undefined : gender })}
                        />
                    )}
                    {showNtrp && <BracketNtrpInput label={`${label} NTRP`} value={player.ntrp} onChange={(ntrp) => patch({ ntrp })} />}
                    {sided && <SegmentedToggle ariaLabel={`${label} 조 · 팀`} options={SIDE_OPTIONS} value={String(player.side)} onValueChange={(side) => patch({ side: Number(side) })} />}
                </div>
            )}
        </li>
    )
}
