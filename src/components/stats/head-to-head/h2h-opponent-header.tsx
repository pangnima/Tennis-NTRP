import { chipClass, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { MemberLabelText } from '@/components/common/member-label-text'
import { cn } from '@/lib/utils'
import { HAND_LABEL } from '@/lib/profile/signup-fields'
import { formatNtrp } from '@/lib/rating/display'

type Props = {
    name: string
    hand: 'right' | 'left' | null
    ntrp: number | null
}

/** 상단 상대 식별 헤더 — 이름 크게 + 주력손/NTRP pill */
export function H2HOpponentHeader({ name, hand, ntrp }: Props) {
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-border pb-3">
            {/* 긴 이름이 카드 밖으로 밀고 나가지 않게 — 닉네임이 먼저 줄고 「(김*수)」는 남는다 */}
            <MemberLabelText label={name} className="text-body font-semibold text-foreground" />
            {hand && <span className={cn(chipClass(), CHIP_NEUTRAL)}>{HAND_LABEL[hand]}</span>}
            {ntrp != null && <span className={cn(chipClass(), CHIP_NEUTRAL)}>NTRP {formatNtrp(ntrp)}</span>}
        </div>
    )
}
