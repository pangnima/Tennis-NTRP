'use client'

import { useState } from 'react'
import { fieldMessageClass } from '@/components/common/field-class'
import { Link } from '@/components/common/app-link'

import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { leaveMatchAsGuestAction, pickInviteGuestAction } from '@/lib/actions/matches'
import { CARD_BASE, CARD_EMPHASIS, TYPO, UNDERLINE_LINK } from '@/lib/design/tokens'
import { claimClosedText, guestClaimCopy, type InviteMe } from '@/lib/matches/invite'
import { withHonorific } from '@/lib/profile/nickname'
import { cn } from '@/lib/utils'

type Props = {
    token: string
    me: InviteMe
    /** 확정된 매칭 — 명단을 바꿀 수 없어 [참가 취소]를 그리지 않는다 */
    confirmed: boolean
    /** 이 자리를 계정으로 가져올 수 있다(확정 전 · 자동 확정 시각 전 — `inviteClaimOpen`) */
    claimOpen: boolean
    /** 가져올 수 있는 기한 한 줄 */
    claimDeadline: string
    /** 이 이름의 전용 링크(경로, 서버가 만든다) — `next`로 실어 보낸다 */
    claimNext?: string
}

/**
 * 초대 화면이 **알아본 비회원**(0109) — 참가 버튼 자리에 선다.
 *   · 등록한 기기(`owner`): 「OO님으로 참가 중입니다」 + [참가 취소]
 *   · 이름을 고른 기기: 「OO님으로 보고 있습니다」 + [내가 아니에요] — 취소는 못 한다(이름은 누구나 고를 수 있어 보는 것만 달라진다)
 * 이름이 이미 「님」으로 끝나면(비회원 이름은 자유 글자) 한 번만 붙인다(`withHonorific` — 12-16).
 * 둘 다 **가입·로그인하면 그 자리가 내 계정으로 승계된다**(0130·0131) — 어떤 이름의 기록이 오는지 여기서 먼저 말하고,
 * 이 화면의 주 행동으로 세운다(12-15 오너 결정 — 강조 카드 + [가입하고 내 기록 가져오기]).
 * **승계는 확정 전 · 기한(경기 종료 + 24시간) 전에만**이다(0132·0133) — 닫힌 매칭에서는 가져오기를 약속하지 않고 가입만 권한다(`next`도 싣지 않는다).
 * [가입]·[로그인]의 `next`는 **이 이름의 전용 링크**다(`?g=`) — 가입하러 다른 브라우저로 나가 쿠키가 사라져도 고른 이름이 따라간다.
 */
export function InviteMeCard({ token, me, confirmed, claimOpen, claimDeadline, claimNext }: Props) {
    const run = useActionRun()
    const [error, setError] = useState<string | null>(null)
    const back = encodeURIComponent(claimNext ?? `/matches/join/${token}`)

    return (
        <section aria-label="내 참가" className={cn(claimOpen ? CARD_EMPHASIS : CARD_BASE, 'space-y-3 p-4')}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p role="status" className={cn(TYPO.body2, 'min-w-0 break-keep wrap-anywhere')}>
                    <span className="font-semibold">{withHonorific(me.name)}</span>으로 {me.owner ? '참가 중입니다' : '보고 있습니다'}. 아래에서 내 게임이 표시됩니다.
                </p>
                {me.owner ? !confirmed && (
                    <ConfirmButton
                        size="sm" variant="danger" tone="destructive" title="참가를 취소할까요?" confirmLabel="참가 취소"
                        description="참가자 명단에서 빠지고, 내가 든 예정 게임(스코어 없음)도 함께 지워집니다."
                        onConfirm={() => run(() => leaveMatchAsGuestAction(token))}
                    >
                        참가 취소
                    </ConfirmButton>
                ) : (
                    <ActionButton size="sm" variant="ghost" onClick={async () => setError(await run(() => pickInviteGuestAction(token, null)))}>내가 아니에요</ActionButton>
                )}
            </div>
            {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
            {claimOpen ? (
                <div className="space-y-2">
                    <p className={cn(TYPO.body2Strong, 'break-keep wrap-anywhere')}>{guestClaimCopy(me.name)}</p>
                    <div className="flex flex-wrap gap-2">
                        <ActionButton size="lg" variant="solid" href={`/signup?next=${back}`} className="min-w-0 flex-1">가입하고 내 기록 가져오기</ActionButton>
                        <ActionButton size="lg" variant="outline" href={`/login?next=${back}`}>로그인</ActionButton>
                    </div>
                    <p className={cn(TYPO.caption, 'break-keep')}>
                        정원이 찬 매칭이어도 이 자리가 그대로 내 계정이 됩니다. {claimDeadline}
                    </p>
                </div>
            ) : (
                <p className={cn(TYPO.caption, 'break-keep')}>
                    {claimClosedText(confirmed)} 회원으로 가입하면 앞으로의 경기가 내 전적과 통계로 쌓입니다.
                    {' '}<Link href="/signup" className={UNDERLINE_LINK}>가입하기</Link>
                </p>
            )}
            {!me.owner && (
                <p className={cn(TYPO.caption, 'break-keep')}>
                    참가 취소는 처음 등록한 기기에서 하거나 호스트에게 요청해 주세요.
                </p>
            )}
        </section>
    )
}
