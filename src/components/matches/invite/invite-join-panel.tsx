'use client'

import { fieldMessageClass } from '@/components/common/field-class'
import { useState } from 'react'
import { Link } from '@/components/common/app-link'

import { ActionButton } from '@/components/common/action-button'
import { GuestAddForm } from '@/components/matches/board/guest-add-form'
import { InviteClaimPrompt } from '@/components/matches/invite/invite-claim-prompt'
import { InviteMeCard } from '@/components/matches/invite/invite-me-card'
import { useActionRun } from '@/components/matches/use-action-run'
import { joinMatchAsGuestAction, pickInviteGuestAction } from '@/lib/actions/matches'
import { CARD_BASE, TYPO, UNDERLINE_LINK } from '@/lib/design/tokens'
import type { PoolPlayer } from '@/lib/games/board'
import type { InviteMe } from '@/lib/matches/invite'
import { withHonorific } from '@/lib/profile/nickname'
import { cn } from '@/lib/utils'
import type { MatchType } from '@/types'

type Props = {
    token: string
    matchType: MatchType
    hostName: string
    /** 명단에 이미 있는 선수 키 — 같은 이름의 비회원을 미리 막는다 */
    takenKeys: string[]
    /** 명단의 비회원 이름 — 「내 이름 고르기」 */
    guestNames: string[]
    /** 새로 참가할 수 없다(확정·모집 마감·정원) — 보기는 계속 된다 */
    blocked: boolean
    confirmed: boolean
    /** 명단의 비회원 자리를 계정으로 가져올 수 있다(확정 전 · 자동 확정 시각 전 — `inviteClaimOpen`) */
    claimOpen: boolean
    /** 가져올 수 있는 기한 한 줄(`claimDeadlineText` — 시각으로 말한다) */
    claimDeadline: string
    /** 알아본 비회원의 전용 링크(경로) — [가입]·[로그인]의 `next`로 실어 쿠키 없이도 이름이 따라가게 한다 */
    claimNext?: string
    /** 이 기기가 기억하는 비회원 — 있으면 버튼 대신 「OO님으로 참가 중」 */
    me?: InviteMe
}

/**
 * 초대 링크 화면의 입구(0108) — 로그인하지 않은 사람에게 두 갈래를 보여 준다.
 *   · [회원으로 참가] = 로그인·가입한 뒤 이 링크로 돌아와 바로 참가자가 된다(가입해도 초대가 이어진다)
 *   · [비회원으로 참가] = 이름·NTRP·성별·주력손을 적으면 명단에 「비회원」으로 오른다. 계정이 없어 스코어는 적지 못하고 이 화면에서 본다
 * **등록한 사람은 기기가 기억한다**(0109, `InviteMeCard`) — 다시 열면 버튼이 아니라 「OO님으로 참가 중」.
 * **명단에 비회원이 있고 확정 전이면 「내 이름 고르기」가 먼저다**(12-15 오너 결정, `InviteClaimPrompt`) — 참가자가 대신 올려 둔
 * 이름의 주인이 링크를 여는 일이 가장 많다. 그때 이 카드는 「명단에 내 이름이 없다면」으로 물러나고 주 행동(노란 버튼)을 내려놓는다.
 * 확정됐거나 기한(경기 종료 + 24시간)이 지난 매칭에서는 가져올 수 없으니(0132·0133) 작은 한 줄 「이미 참가했나요?」만 남는다 — 고르면 내 게임이 표시될 뿐이다.
 */
export function InviteJoinPanel({ token, matchType, hostName, takenKeys, guestNames, blocked, confirmed, claimOpen, claimDeadline, claimNext, me }: Props) {
    const run = useActionRun()
    const [open, setOpen] = useState(false)
    const [pickError, setPickError] = useState<string | null>(null)
    const back = `/matches/join/${token}`

    if (me) return <InviteMeCard token={token} me={me} confirmed={confirmed} claimOpen={claimOpen} claimDeadline={claimDeadline} claimNext={claimNext} />

    const prompt = claimOpen && guestNames.length > 0
    const join = (guest: PoolPlayer) =>
        run(() => joinMatchAsGuestAction(token, { name: guest.name, ntrp: guest.ntrp ?? 0, gender: guest.gender, hand: guest.hand }))
    const picker = !prompt && guestNames.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3">
            <span className={cn(TYPO.body2, 'break-keep')}>이미 참가했나요? 내 이름을 누르세요</span>
            <span className="flex flex-wrap gap-1.5">
                {guestNames.map((name) => (
                    <ActionButton key={name} size="sm" onClick={async () => setPickError(await run(() => pickInviteGuestAction(token, name)))}>{name}</ActionButton>
                ))}
            </span>
            {pickError && <p role="alert" className={fieldMessageClass('destructive', 'basis-full')}>{pickError}</p>}
        </div>
    )

    return (
        <div className="space-y-3">
            {prompt && <InviteClaimPrompt token={token} guestNames={guestNames} deadline={claimDeadline} />}
            <section aria-label="매칭 참가" className={cn(CARD_BASE, 'space-y-3 p-4')}>
                {blocked ? (
                    <p className={cn(TYPO.body2, 'break-keep')}>모집이 마감된 매칭입니다. 아래에서 참가자와 대진을 볼 수 있습니다.</p>
                ) : (
                    <>
                        <p className={cn(TYPO.body2, 'break-keep')}>
                            {prompt ? '명단에 내 이름이 없다면 새로 참가해 주세요.' : `${withHonorific(hostName)}이 초대한 매칭입니다. 어떻게 참가할까요?`}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <ActionButton size="lg" variant={prompt ? 'outline' : 'solid'} href={`/login?next=${encodeURIComponent(back)}`}>회원으로 참가</ActionButton>
                            <ActionButton size="lg" aria-expanded={open} onClick={() => setOpen((v) => !v)}>비회원으로 참가</ActionButton>
                        </div>
                        <p className={cn(TYPO.caption, 'break-keep')}>
                            회원은 로그인하거나 가입하면 바로 참가자가 되고, 경기가 내 전적과 통계로 쌓입니다.
                            {' '}<Link href={`/signup?next=${encodeURIComponent(back)}`} className={UNDERLINE_LINK}>가입하기</Link>
                        </p>
                        {open && (
                            <>
                                <GuestAddForm
                                    matchType={matchType} submitLabel="참가하기" taken={(key) => takenKeys.includes(key)} onAdd={join}
                                    note="이름·NTRP·성별·주력손을 적으면 참가자 명단에 「비회원」으로 오릅니다. 스코어 입력은 회원 참가자가 합니다."
                                />
                                <p className={cn(TYPO.caption, 'break-keep')}>
                                    적은 정보는 이 매칭의 참가자에게 보이고 경기 기록에 남습니다. 이 기기는 참가한 사람을 기억합니다.
                                    {' '}<Link href="/privacy" className={UNDERLINE_LINK}>개인정보처리방침</Link>
                                </p>
                            </>
                        )}
                    </>
                )}
                {picker}
            </section>
        </div>
    )
}
