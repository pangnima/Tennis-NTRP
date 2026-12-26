'use client'

import { NativeSelect } from '@/components/common/native-select'
import type { PoolPlayer } from '@/lib/games/board'
import { splitMemberLabel } from '@/lib/profile/mask-name'
import { GENDER_SHORT_LABEL } from '@/lib/profile/signup-fields'
import { cn } from '@/lib/utils'

type Props = {
    value: string | null
    pool: PoolPlayer[]
    label: string
    onChange: (key: string | null) => void
    disabled?: boolean
    /** 좁은 칸(카드 모드의 좌우 배치) — 회원은 **닉네임만** + 성별(「백핸드장인 · 남」). 「(김*수)」까지 붙이면 90px 칸에서 이름이 다 잘린다(오너 12-16) */
    compact?: boolean
}

/**
 * 선수 자리 하나 — 네이티브 select라 모바일에서는 기기의 선택 창이 뜬다. 같은 게임의 다른 자리에 있던 사람을 고르면
 * 두 자리가 맞바꿔진다(`setSlot`). 겉은 `NativeSelect`(화살표 하나 — 12-26). **카드 모드(`compact`)는 44px** — 가운데 스코어 칸과 같은 높이다(12-26 오너 결정. 표 모드는 36).
 * 이름 옆에 성별(남/여)을 붙여 혼복 배치를 손으로 고칠 때 보이게 한다. 글자는 16px — 폼 요소는 어디서나 16px다(globals.css, iOS 확대 방지).
 */
const withGender = (name: string, p: PoolPlayer) => (p.gender ? `${name} · ${GENDER_SHORT_LABEL[p.gender]}` : name)
const labelOf = (p: PoolPlayer) => withGender(p.name, p)
/** 좁은 칸의 글자 — 회원은 라벨의 앞(닉네임)만, 비회원은 적은 이름 그대로(괄호가 있어도 이름이다) */
const compactOf = (p: PoolPlayer) => withGender(p.isMember ? splitMemberLabel(p.name).head : p.name, p)

export function BoardSlotSelect({ value, pool, label, onChange, disabled, compact = false }: Props) {
    const text = (p: PoolPlayer) => (compact ? compactOf(p) : labelOf(p))
    const members = pool.filter((p) => p.isMember)
    const guests = pool.filter((p) => !p.isMember)
    return (
        <NativeSelect
            aria-label={label}
            value={value ?? ''}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value || null)}
            size={compact ? 'lg' : 'md'}
            compact={compact}
            className={cn(compact ? 'pl-1.5' : 'pl-2', !value && 'border-dashed text-muted-foreground')}
        >
            <option value="">{compact ? '선택' : '선수 선택'}</option>
            <optgroup label="참가자">
                {members.map((p) => <option key={p.key} value={p.key}>{text(p)}</option>)}
            </optgroup>
            {guests.length > 0 && (
                <optgroup label="비회원">
                    {guests.map((p) => <option key={p.key} value={p.key}>{text(p)}</option>)}
                </optgroup>
            )}
        </NativeSelect>
    )
}
