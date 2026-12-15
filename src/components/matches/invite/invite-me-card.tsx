'use client'

import Link from 'next/link'

import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { leaveMatchAsGuestAction, pickInviteGuestAction } from '@/lib/actions/matches'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { guestClaimCopy, type InviteMe } from '@/lib/matches/invite'
import { cn } from '@/lib/utils'

type Props = {
    token: string
    me: InviteMe
    /** 확정된 매칭 — 명단을 바꿀 수 없어 [참가 취소]를 그리지 않는다 */
    confirmed: boolean
}

/**
 * 초대 화면이 **알아본 비회원**(0109) — 참가 버튼 자리에 선다.
 *   · 등록한 기기(`owner`): 「OO님으로 참가 중입니다」 + [참가 취소], 그리고 **가입·로그인하면 그 자리가 내 계정으로 승계된다**는 한 줄(0130)
 *   · 이름을 고른 기기: 「OO님으로 보고 있습니다」 + [내가 아니에요] — 취소는 못 하고, 승계도 등록한 기기에서만 된다
 *     (이름은 비밀이 아니라 아무나 고를 수 있어, 이름만으로 남의 기록을 가져가게 두지 않는다)
 */
export function InviteMeCard({ token, me, confirmed }: Props) {
    const run = useActionRun()
    const back = `/matches/join/${token}`
    const signup = `/signup?next=${encodeURIComponent(back)}`
    const login = `/login?next=${encodeURIComponent(back)}`

    return (
        <section aria-label="내 참가" className={cn(CARD_BASE, 'space-y-2 p-4')}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p role="status" className={cn(TYPO.body2, 'break-keep')}>
                    <span className="font-semibold">{me.name}</span>님으로 {me.owner ? '참가 중입니다' : '보고 있습니다'}. 아래에서 내 게임이 표시됩니다.
                </p>
                {me.owner ? !confirmed && (
                    <ConfirmButton
                        size="sm" variant="danger" tone="destructive" title="참가를 취소할까요?" confirmLabel="참가 취소"
                        description="참가자 명단에서 빠집니다. 이미 짜인 대진에는 이름이 남을 수 있습니다."
                        onConfirm={() => run(() => leaveMatchAsGuestAction(token))}
                    >
                        참가 취소
                    </ConfirmButton>
                ) : (
                    <ActionButton size="sm" variant="ghost" onClick={() => run(() => pickInviteGuestAction(token, null))}>내가 아니에요</ActionButton>
                )}
            </div>
            <p className={cn(TYPO.caption, 'break-keep')}>
                {me.owner ? (
                    <>
                        가입하거나 로그인하면 <span className="font-medium text-foreground">{guestClaimCopy(me.name)}</span> 정원이 찬 매칭이어도 이 자리가 그대로 내 계정이 됩니다.
                        {' '}<Link href={signup} className="underline underline-offset-2">가입하기</Link>
                        {' · '}<Link href={login} className="underline underline-offset-2">로그인</Link>
                    </>
                ) : (
                    <>
                        참가 취소는 처음 등록한 기기에서 하거나 호스트에게 요청해 주세요. 기록 승계도 그 기기에서 가입하거나 로그인할 때 이어집니다 — 이 기기에서는 명단의 이름만 골랐습니다.
                    </>
                )}
            </p>
        </section>
    )
}
