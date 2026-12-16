'use client'

import { useState } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { CHIP_ATTENTION, chipClass } from '@/components/common/chip-class'
import { FormError } from '@/components/common/form-error'
import { useActionRun } from '@/components/matches/use-action-run'
import { claimInviteGuestAction, pickInviteGuestAction } from '@/lib/actions/matches'
import { CARD_EMPHASIS, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 초대 화면의 **첫 자리** — 명단에서 내 이름 고르기(12-15 오너 결정, 0132).
 *
 * 참가자가 대신 이름을 올려 둔 사람(호스트가 [+ 비회원]으로 넣은 「게스트A」)이 링크를 열었을 때 가장 먼저 할 일은
 * 새로 참가하는 것이 아니라 **자기 이름을 고르는 것**이다 — 고르면 `InviteMeCard`가 [가입하고 내 기록 가져오기]를 세우고,
 * 가입·로그인하면 그 이름의 대진·스코어가 계정으로 이어진다(`claim_match_guest`). 그래서 참가 버튼보다 위에, 강조 카드로 선다.
 * 명단에 비회원이 있고 **확정 전 · 기한 전**일 때만 그린다(`inviteClaimOpen`) — 모집 마감·정원이 찬 매칭에서도 선다(자리 수가 그대로다).
 * 호스트가 **전용 링크**를 건넸으면 이 카드를 건너뛴다(이름이 이미 골라져 `InviteMeCard`가 선다).
 * 팝업이 아니다: 대진만 보러 온 사람·처음 참가하는 사람을 막지 않는다(아래 카드가 「명단에 내 이름이 없다면」을 맡는다).
 *
 * **`member`** — 참가가 막혀 초대 화면으로 돌아온 **로그인 회원**의 갈래(12-16 오너 결정). 이미 회원이라 가입·로그인이 없다:
 * 이름을 누르면 그 자리를 바로 이 계정으로 가져와 매칭으로 간다(`claimInviteGuestAction`). 「가입 전에 먼저」 칩은 없다.
 */
export function InviteClaimPrompt({ token, guestNames, deadline, member = false }: { token: string; guestNames: string[]; deadline: string; member?: boolean }) {
    const run = useActionRun()
    const [error, setError] = useState<string | null>(null)
    const pick = async (name: string) => setError(await run(() => (member ? claimInviteGuestAction(token, name) : pickInviteGuestAction(token, name))))

    return (
        <section aria-labelledby="invite-claim-title" className={cn(CARD_EMPHASIS, 'space-y-3 p-4')}>
            <div className="space-y-1.5">
                {/* 순서를 말한다 — 이름을 고르지 않고 가입하면 기록이 이어지지 않는다(새 참가자가 되거나, 만석이면 들어가지 못한다) */}
                {!member && <span className={cn(chipClass({ size: 'micro' }), CHIP_ATTENTION)}>가입 전에 먼저</span>}
                <h2 id="invite-claim-title" className={cn(TYPO.h4, 'break-keep')}>{member ? '명단에 내 이름이 있나요?' : '명단에서 내 이름을 골라 주세요'}</h2>
                <p className={cn(TYPO.body2, 'break-keep')}>
                    {member
                        ? '참가자가 대신 올려 둔 내 이름을 고르면 그 자리를 이 계정으로 가져옵니다. 그 이름으로 남긴 대진·스코어가 내 전적과 통계가 됩니다.'
                        : '이름을 고르고 가입하면 그 이름으로 남긴 대진·스코어가 내 계정의 전적과 통계가 됩니다.'}
                </p>
            </div>
            <div className="flex flex-wrap gap-2">
                {guestNames.map((name) => (
                    <ActionButton key={name} size="lg" variant="outline" className="max-w-full" onClick={() => pick(name)}>
                        <span className="min-w-0 truncate">{name}</span>
                    </ActionButton>
                ))}
            </div>
            {error && <FormError>{error}</FormError>}
            <p className={cn(TYPO.caption, 'break-keep')}>{deadline}</p>
        </section>
    )
}
