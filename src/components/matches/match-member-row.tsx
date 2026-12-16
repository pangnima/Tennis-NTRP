import type { ReactNode } from 'react'

import { CARD_GRID, CARD_HEAD_ACTION, CARD_WIDE, ROW_BOX, ROW_GRID, ROW_PAD } from '@/components/common/data-list'
import { UserAvatar } from '@/components/common/user-avatar'
import { MatchLeaveButton, MatchRemoveButton } from '@/components/matches/match-actions'
import { MatchGuestLinkButton, MatchGuestRemoveButton } from '@/components/matches/match-guest-actions'
import { GenderChip, NtrpTierCell, PersonCell } from '@/components/matches/person-cells'
import { ROLE_LABEL, rolePillClass } from '@/lib/design/member-badges'
import { TYPO } from '@/lib/design/tokens'
import { formatDominantHand } from '@/lib/profile/signup-fields'
import type { MatchGuest, MatchMember } from '@/lib/queries/matches'
import { cn } from '@/lib/utils'
import { formatNtrp } from '@/lib/rating/display'

/**
 * 표 모드의 열 — 참가자(이름·성별) │ 구분 │ NTRP·티어 │ 주력손 │ (정산) │ 행동. 열 제목 줄과 줄이 같은 상수를 읽는다.
 * 모양은 셋: `base` = 정산 전·비참가자 / `settle` = 정산 중인 매칭의 참가자(칩 하나) / `payee` = 받는 사람(칩 + 버튼).
 * 행마다 독립 grid라 폭은 전부 고정값이다.
 */
export type MemberTable = 'base' | 'settle' | 'payee'
/**
 * 마지막 열(행동)의 폭은 둘 — 보통은 버튼 하나(`one`), 호스트가 비회원 줄에서 [링크 복사]·[빼기] 둘을 볼 때는 넓다(`two`).
 * 표의 모든 줄이 같은 값을 읽는다(`wideAction` — 섹션이 한 번 정해 줄마다 넘긴다).
 */
const COLS: Record<MemberTable, { one: string; two: string }> = {
    base: {
        one: '@4xl:grid-cols-[minmax(0,1fr)_4.5rem_8.5rem_5rem_5.5rem]',
        two: '@4xl:grid-cols-[minmax(0,1fr)_4.5rem_8.5rem_5rem_9.5rem]',
    },
    settle: {
        one: '@4xl:grid-cols-[minmax(0,1fr)_4.5rem_8.5rem_5rem_5.5rem_5.5rem]',
        two: '@4xl:grid-cols-[minmax(0,1fr)_4.5rem_8.5rem_5rem_5.5rem_9.5rem]',
    },
    payee: {
        one: '@4xl:grid-cols-[minmax(0,1fr)_4.5rem_8.5rem_5rem_10.5rem_5.5rem]',
        two: '@4xl:grid-cols-[minmax(0,1fr)_4.5rem_8.5rem_5rem_10.5rem_9.5rem]',
    },
}
const colsOf = (table: MemberTable, wideAction?: boolean) => COLS[table][wideAction ? 'two' : 'one']
const LABELS = ['참가자', '구분', 'NTRP · 티어', '주력손']
/** 마지막 열(행동)의 제목 — 열 수를 맞춘다(12-16). 비어 있던 머리라 `[나가기]`·`[내보내기]`·`[링크 복사]`가 어느 열인지 읽히지 않았다 */
export const MEMBER_ACTION_HEAD = '관리'
export const memberHead = (table: MemberTable, wideAction?: boolean) => ({
    cols: colsOf(table, wideAction), labels: [...LABELS, ...(table === 'base' ? [MEMBER_ACTION_HEAD] : ['정산', MEMBER_ACTION_HEAD])],
})

const CARD_ONLY = '@max-4xl:rounded-lg @max-4xl:border @max-4xl:border-border @max-4xl:bg-card @max-4xl:p-4'
export const memberRowClass = (table: MemberTable, wideAction?: boolean) => cn(CARD_ONLY, CARD_GRID, ROW_GRID, ROW_PAD, ROW_BOX, colsOf(table, wideAction))
export const MEMBER_META = cn('flex flex-wrap items-center gap-x-3 gap-y-1 @4xl:contents', CARD_WIDE)
/**
 * 「정산」 칸 — 표에서는 다섯째 열, **카드에서는 제 줄**(둘째 줄의 구분·NTRP·주력손 아래 왼쪽).
 * 카드에서 줄의 행동([내보내기]·[나가기]·[빼기])은 첫 줄 오른쪽에 있다 — 손가락 기기의 44px 누름 영역이
 * 세로로 4px 겹쳐 오탭이 났다(12-15: 카드 높이 106px에서 [내보내기] 592~624 · [취소] 626~670).
 * 자리를 갈라 두면 같은 오른쪽 끝에 서지 않는다.
 */
export const MEMBER_SETTLE_CELL = 'flex items-center gap-2 @max-4xl:col-span-2 @max-4xl:row-start-3 @max-4xl:justify-self-start @4xl:col-start-5'
/**
 * 버튼 없는 「정산」 칸(칩 하나 — 받는 사람이 아닌 참가자가 보는 표) — 카드에서는 **둘째 줄 끝**에 붙인다(12-15 E2E: 제 줄을 두면
 * 카드가 132px로 커졌다). 버튼이 없어 첫 줄의 행동과 겹칠 일이 없다. 표에서는 `MEMBER_META`가 contents라 다섯째 열이다.
 */
const MEMBER_SETTLE_INLINE = 'flex items-center gap-2 @4xl:col-start-5'

/** 「정산」 칸 — 받는 사람의 표(버튼이 선다)는 제 줄, 그 밖에는 둘째 줄 끝 */
function SettleCell({ table, inline, children }: { table: MemberTable; inline: boolean; children?: ReactNode }) {
    if (table === 'base' || (table === 'settle') !== inline) return null
    return <div role="cell" className={inline ? MEMBER_SETTLE_INLINE : MEMBER_SETTLE_CELL}>{children}</div>
}

/** 줄 끝의 행동 — 내 줄은 [나가기](호스트 제외), 호스트가 보는 남의 줄은 [내보내기] */
export type MemberRowAction = 'leave' | 'remove' | null

type Props = {
    member: MatchMember
    /** 보는 사람 본인의 줄 — 배경색으로만 구별한다(「(나)」는 본인에게만 보이는 글자라 덧붙이지 않는다) */
    isMe: boolean
    action: MemberRowAction
    matchId: string
    table: MemberTable
    /** 「정산」 칸의 내용 — `table`이 `base`가 아니면 비어 있어도 칸은 그린다(행동 칸이 제 열에 서게) */
    settle?: ReactNode
    /** 정산 완료된 사람 — 명단에서 빠질 수 없어 [나가기]·[내보내기]가 꺼진다(0122, 이유는 같은 줄의 칩이 말한다) */
    locked?: boolean
    /** 행동 열이 넓은 표(비회원 줄에 버튼이 둘) — 모든 줄이 같은 열 폭을 쓴다 */
    wideAction?: boolean
}

/**
 * 매칭 참가자 한 명 — `DataList` 안에서 그린다. 함께 칠 사람을 고를 때 보는 값(성별·실력·주력손).
 *   · 표 모드: 한 줄(참가자 │ 구분 │ NTRP·티어 │ 주력손 │ (정산) │ 행동)
 *   · 카드 모드: 1줄 = 사진·이름(「닉네임(김*수)」)·성별 + 오른쪽 [나가기]/[내보내기] · 2줄 = 구분 · NTRP·티어 · 주력손(· 정산 칩)
 *     · 3줄 = 받는 사람의 「정산」 칸(칩 + 버튼 — 첫 줄의 행동과 자리를 갈라 오탭을 막는다, 12-15)
 *     (행동이 따로 한 줄을 차지하면 카드가 괜히 커진다 — `CARD_HEAD_ACTION`)
 */
export function MatchMemberRow({ member, isMe, action, matchId, table, settle, locked, wideAction }: Props) {
    const role = member.role === 'host' ? 'host' : 'guest'
    return (
        <div role="row" className={cn(memberRowClass(table, wideAction), isMe && 'bg-self/10')}>
            <PersonCell person={member} role="cell" />
            <div role="presentation" className={MEMBER_META}>
                <span role="cell" className="justify-self-start"><span className={rolePillClass(role)}>{ROLE_LABEL[role]}</span></span>
                <NtrpTierCell person={member} role="cell" />
                <span role="cell" className={cn(TYPO.body2, 'tabular-nums')}>{formatDominantHand(member.dominantHand) ?? '-'}</span>
                <SettleCell table={table} inline>{settle}</SettleCell>
            </div>
            <SettleCell table={table} inline={false}>{settle}</SettleCell>
            {action && (
                <div role="cell" className={cn('@4xl:justify-self-end', CARD_HEAD_ACTION)}>
                    {action === 'leave'
                        ? <MatchLeaveButton matchId={matchId} disabled={locked} />
                        : <MatchRemoveButton matchId={matchId} userId={member.id} name={member.name} disabled={locked} />}
                </div>
            )}
        </div>
    )
}

/**
 * 명단의 **비회원** 한 명(0108) — 회원 줄과 같은 열. 계정이 없어 사진·통계 링크·티어가 없고,
 * 닉네임 자리에 **어떻게 들어왔는지**(「여자01 추가」/「초대 링크」)가 선다. [빼기]는 호스트와 넣은 사람만.
 * 호스트에게는 [빼기] 앞에 **[링크 복사]**(그 사람만의 초대 링크 — `linkPath`가 올 때만, `MatchGuestLinkButton`).
 * 좁은 카드에서는 버튼이 하나여도 **맨 아래 제 줄**에 선다 — 머리 오른쪽에 두면 「닉네임(김*수) 추가」가 잘린다(12-16 E2E).
 */
type GuestProps = {
    guest: MatchGuest; canRemove: boolean; table: MemberTable; settle?: ReactNode; locked?: boolean
    /** 이 비회원의 전용 초대 링크(경로) — 호스트 · 승계가 열려 있을 때만 온다 */
    linkPath?: string
    wideAction?: boolean
}
export function MatchGuestRow({ guest, canRemove, table, settle, locked, linkPath, wideAction }: GuestProps) {
    return (
        <div role="row" className={memberRowClass(table, wideAction)}>
            <span role="cell" className="flex min-w-0 flex-1 items-center gap-2.5">
                <UserAvatar name={guest.name} />
                <span className={cn(TYPO.bodyStrong, 'flex min-w-0 items-center gap-1.5 @4xl:text-body2 @4xl:font-medium')}>
                    <span className="max-w-[60%] shrink-0 truncate">{guest.name}</span>
                    <GenderChip gender={guest.gender} />
                    <span className="min-w-0 truncate text-body2 font-normal">{guest.addedBy ? `${guest.addedByName ?? '참가자'} 추가` : '초대 링크'}</span>
                </span>
            </span>
            <div role="presentation" className={MEMBER_META}>
                <span role="cell" className="justify-self-start"><span className={rolePillClass('nonmember')}>{ROLE_LABEL.nonmember}</span></span>
                <span role="cell" className={cn(TYPO.body2, 'tabular-nums')}>{formatNtrp(guest.ntrp)}</span>
                <span role="cell" className={cn(TYPO.body2, 'tabular-nums')}>{formatDominantHand(guest.hand) ?? '-'}</span>
                <SettleCell table={table} inline>{settle}</SettleCell>
            </div>
            <SettleCell table={table} inline={false}>{settle}</SettleCell>
            {(canRemove || linkPath) && (
                // 버튼이 둘(호스트의 [링크 복사]·[빼기])이면 카드에서는 맨 아래 제 줄로 — 첫 줄에 두면 390px에서 이름이 두세 글자로 잘렸다(12-15 E2E)
                <div role="cell" className={cn('flex items-center gap-1.5 @4xl:justify-self-end', '@max-4xl:col-span-2 @max-4xl:justify-self-start')}>
                    {linkPath && <MatchGuestLinkButton name={guest.name} path={linkPath} />}
                    {canRemove && <MatchGuestRemoveButton guestId={guest.id} name={guest.name} disabled={locked} />}
                </div>
            )}
        </div>
    )
}
