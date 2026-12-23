import type { ReactNode } from 'react'

import { UserAvatar } from '@/components/common/user-avatar'
import { MatchGuestLinkButton, MatchGuestRemoveButton } from '@/components/matches/match-guest-actions'
import { MatchGuestEditButton } from '@/components/matches/match-guest-edit-dialog'
import { MEMBER_META, memberRowClass, SettleCell, type MemberTable } from '@/components/matches/match-member-row'
import { GenderChip } from '@/components/matches/person-cells'
import { ROLE_LABEL, rolePillClass } from '@/lib/design/member-badges'
import { TYPO } from '@/lib/design/tokens'
import { formatDominantHand } from '@/lib/profile/signup-fields'
import type { MatchGuest } from '@/lib/queries/matches'
import { formatNtrp } from '@/lib/rating/display'
import { cn } from '@/lib/utils'
import type { MatchType } from '@/types'

/**
 * 명단의 **비회원** 한 명(0108) — 회원 줄과 같은 열. 계정이 없어 사진·통계 링크·티어가 없고,
 * 닉네임 자리에 **어떻게 들어왔는지**(「여자01 추가」/「초대 링크」)가 선다. [빼기]는 호스트와 넣은 사람만.
 * 호스트에게는 [빼기] 앞에 **[링크 복사]**(그 사람만의 초대 링크 — `linkPath`가 올 때만, `MatchGuestLinkButton`)와
 * **[수정]**(NTRP · 성별 · 주력손 — 확정 전에만, `editIn`이 올 때, 0138)이 선다.
 * 좁은 자리에서는 버튼이 **둘째 줄 오른쪽**(구분 · NTRP · 주력손 옆)에 선다(12-23 — 제 줄을 따로 두면 줄이 세 줄로 커졌다).
 * 호스트의 버튼 셋이 서면 360px에서는 구분 · NTRP · 주력손이 두 줄로 접힌다(390px부터 한 줄 — 버튼을 제 줄로 내리는 것보다 낮다).
 * 머리 줄 오른쪽에는 두지 않는다 — 「닉네임(김*수) 추가」가 잘린다(12-16 E2E). 그래서 이름 칸은 두 칸을 다 쓴다.
 */
type GuestProps = {
    guest: MatchGuest; canRemove: boolean; table: MemberTable; settle?: ReactNode; locked?: boolean
    /** 이 비회원의 전용 초대 링크(경로) — 호스트 · 승계가 열려 있을 때만 온다 */
    linkPath?: string
    wideAction?: boolean
    /** 호스트 · 확정 전에만 온다 — 그 매칭의 종목([수정] 팝업의 성별 고정 규칙이 읽는다) */
    editIn?: MatchType
}
export function MatchGuestRow({ guest, canRemove, table, settle, locked, linkPath, wideAction, editIn }: GuestProps) {
    return (
        <div role="row" className={memberRowClass(table, wideAction)}>
            <span role="cell" className="flex min-w-0 flex-1 items-center gap-2.5 @max-4xl:col-span-2">
                <UserAvatar name={guest.name} />
                <span className={cn(TYPO.bodyStrong, 'flex min-w-0 items-center gap-1.5 @4xl:text-body2 @4xl:font-medium')}>
                    <span className="max-w-[60%] shrink-0 truncate">{guest.name}</span>
                    <GenderChip gender={guest.gender} />
                    <span className="min-w-0 truncate text-body2 font-normal">{guest.addedBy ? `${guest.addedByName ?? '참가자'} 추가` : '초대 링크'}</span>
                </span>
            </span>
            <div role="presentation" className={cn(MEMBER_META, '@max-4xl:col-span-1')}>
                <span role="cell" className="justify-self-start"><span className={rolePillClass('nonmember')}>{ROLE_LABEL.nonmember}</span></span>
                <span role="cell" className={cn(TYPO.body2, 'tabular-nums')}>{formatNtrp(guest.ntrp)}</span>
                <span role="cell" className={cn(TYPO.body2, 'tabular-nums')}>{formatDominantHand(guest.hand) ?? '-'}</span>
                <SettleCell table={table} inline>{settle}</SettleCell>
            </div>
            <SettleCell table={table} inline={false}>{settle}</SettleCell>
            {(canRemove || linkPath || editIn) && (
                // 좁은 자리에서는 둘째 줄 오른쪽 — 첫 줄에 두면 390px에서 이름이 두세 글자로 잘렸다(12-15 E2E)
                <div role="cell" className={cn('flex items-center gap-1.5 @4xl:justify-self-end', '@max-4xl:col-start-2 @max-4xl:row-start-2 @max-4xl:gap-1')}>
                    {linkPath && <MatchGuestLinkButton name={guest.name} path={linkPath} />}
                    {editIn && <MatchGuestEditButton guest={guest} matchType={editIn} />}
                    {canRemove && <MatchGuestRemoveButton guestId={guest.id} name={guest.name} disabled={locked} />}
                </div>
            )}
        </div>
    )
}
