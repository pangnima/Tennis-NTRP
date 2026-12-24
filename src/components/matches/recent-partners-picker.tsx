'use client'

import { ActionButton } from '@/components/common/action-button'
import type { MemberPick } from '@/components/common/member-search/member-pick-chips'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = {
    /** 최근에 함께 친 회원(최근순) — 서버가 이름을 라벨로 바꿔 보낸다 */
    partners: MemberPick[]
    /** 검색으로 고른 사람과 **같은 배열** — 넣는 방법이 둘이어도 고른 사람은 한 목록이다 */
    picks: MemberPick[]
    onChange: (picks: MemberPick[]) => void
    max: number
    /** 이미 이 매칭에 있는 회원 — 감추지 않고 비활성으로 보인다 */
    disabledIds: string[]
    /** 줄의 이름 — 같은 칩 줄을 「친구」(0144)도 쓴다 */
    label?: string
}

/**
 * [회원 초대] 팝업 맨 위 「최근 함께 친 사람」 — 이름을 검색하지 않고 한 번 눌러 고른다.
 * 누르는 것은 버튼 하나(`ActionButton` sm — 손가락 누름 영역 44px)에 고른 회원 칩(`MemberPickChips`)과 같은 「고른 것」 톤을 입혔다:
 * 고르기 전에는 테두리만, 고르면 바탕이 찬다(`aria-pressed`).
 * **「친구」 줄도 이 컴포넌트다**(0144 — `label`만 다르다. 두 줄에 같은 사람이 있어도 고른 것은 한 배열이라 함께 눌린다).
 * 함께 친 사람이 없으면 아무것도 그리지 않는다(빈 안내를 두지 않는다 — 아래 검색이 그대로 있다).
 */
export function RecentPartnersPicker({ partners, picks, onChange, max, disabledIds, label = '최근 함께 친 사람' }: Props) {
    if (partners.length === 0) return null
    const picked = new Set(picks.map((p) => p.userId))
    const full = picks.length >= max

    function toggle(partner: MemberPick) {
        if (picked.has(partner.userId)) onChange(picks.filter((p) => p.userId !== partner.userId))
        else if (!full) onChange([...picks, { userId: partner.userId, name: partner.name }])
    }

    return (
        <div className="space-y-2">
            <p className={TYPO.caption}>{label}</p>
            <ul className="flex flex-wrap gap-2">
                {partners.map((partner) => {
                    const selected = picked.has(partner.userId)
                    const already = disabledIds.includes(partner.userId)
                    return (
                        <li key={partner.userId} className="min-w-0 max-w-full">
                            <ActionButton
                                size="sm"
                                aria-pressed={selected}
                                aria-label={already ? `${partner.name} 이미 참가 중` : undefined}
                                disabled={already || (!selected && full)}
                                onClick={() => toggle(partner)}
                                className={cn('max-w-full rounded-full border-selected/40 text-selected hover:bg-selected/10', selected && 'bg-selected/10')}
                            >
                                <span className="truncate">{partner.name}</span>
                            </ActionButton>
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}
