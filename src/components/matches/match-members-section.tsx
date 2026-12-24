import type { MemberPick } from '@/components/common/member-search/member-pick-chips'
import { MatchGuestAddButton } from '@/components/matches/match-guest-actions'
import { MatchHostTools } from '@/components/matches/match-host-tools'
import { MatchGuestRow } from '@/components/matches/match-guest-row'
import { memberHead, MatchMemberRow, type MemberRowAction, type MemberTable } from '@/components/matches/match-member-row'
import { MatchRosterFold } from '@/components/matches/match-roster-fold'
import { MatchMembersHeader } from '@/components/matches/match-members-header'
import { SettlementCell } from '@/components/matches/settlement/settlement-rows'
import { guestKey } from '@/lib/games/board'
import { isMatchFull } from '@/lib/matches/fee'
import { foldedRosterIndexes } from '@/lib/matches/roster-fold'
import { isRosterLocked, type MemberSettlement } from '@/lib/matches/settlement'
import type { MatchGuest, MatchMember } from '@/lib/queries/matches'
import type { MatchType } from '@/types'

type Props = {
    matchId: string
    matchType: MatchType
    viewerId: string
    members: MatchMember[]
    /** 명단의 비회원(0108) — 회원 줄 뒤에 서고 인원에 함께 센다 */
    guests: MatchGuest[]
    isHost: boolean
    isMember: boolean
    confirmed: boolean
    isListed: boolean
    inviteToken: string | null
    /** 모집 마감 중 · 대기 중 신청 수 — 호스트 도구가 읽는다 */
    closed: boolean
    applicantCount: number
    /** 정원(0104) — 제목에 「참가자 2/4명」 */
    capacity: number
    /** 정산(0121) — 참가 회원에게만 온다. 시작했으면 제목에 진행 상황, 줄마다 「정산」 칸이 붙는다 */
    settle: MemberSettlement | null
    /** 비회원마다의 전용 초대 링크(비회원 id → 경로) — 호스트 · 승계가 열려 있을 때만 온다(`guest-link.ts`) */
    guestLinks?: Record<string, string>
    /** 호스트가 최근 함께 친 회원 — [회원 초대] 팝업의 칩(호스트 · 확정 전에만 온다) */
    recentPartners?: MemberPick[]
    /** 호스트의 친구(0144) — 같은 팝업의 「친구」 칩(호스트 · 확정 전에만 온다) */
    friends?: MemberPick[]
}

/**
 * 「참가자 N/정원명」(회원 + 비회원) — 제목 옆은 호스트의 사람 다루기([모집 마감]/[마감 해제]·[회원 초대]·[초대 링크 복사]·비공개면 [비밀번호 변경]),
 * 표의 줄 끝은 내 줄 [나가기] · 호스트가 보는 남의 줄 [내보내기] · 비회원 줄 [빼기](호스트·넣은 사람) —
 * 호스트의 비회원 줄에는 그 앞에 **[링크 복사]**(그 사람만의 초대 링크, 12-15)와 **[수정]**(NTRP · 성별 · 주력손, 12-23)이 서고 그때 행동 열이 넓어진다.
 * **정산도 이 표가 말한다**(12-10 — 따로 섹션을 두지 않는다): 제목에 「정산 2/3명 · 1인당 N원」, 줄마다 「정산」 칸(상태 칩,
 * 받는 사람에게는 [정산 완료] 또는 [취소]). 정산 완료된 줄은 [나가기]·[내보내기]·[빼기]가 꺼진다(0122). 알림의 `#settlement`가 이 섹션으로 온다.
 * 표 아래 **[+ 비회원 추가]**는 참가자 누구나 — 정원이 찼거나 모집 마감이면 호스트에게만 보인다(직접 초대와 같은 규칙).
 * 확정된 매칭에서는 명단을 바꾸지 않는다. 12명을 넘는 명단은 앞의 10명만 보이고 나머지는 [N명 더 보기] 뒤로 간다(RS-15).
 */
export function MatchMembersSection({
    matchId, matchType, viewerId, members, guests, isHost, isMember, confirmed, isListed, inviteToken, closed, applicantCount, capacity, settle, guestLinks, recentPartners = [], friends = [],
}: Props) {
    const headcount = members.length + guests.length
    const actionOf = (m: MatchMember): MemberRowAction => {
        if (confirmed || m.role === 'host') return null
        if (m.id === viewerId) return 'leave'
        return isHost ? 'remove' : null
    }
    // 정산이 시작된 매칭만 「정산」 칸이 생긴다 — 받는 사람의 칸은 버튼이 들어가 넓다
    const table: MemberTable = !settle?.settlement ? 'base' : settle.isPayee ? 'payee' : 'settle'
    const lines = new Map(settle?.summary.lines.map((l) => [l.key, l]))
    const cell = (key: string) => table !== 'base' && <SettlementCell matchId={matchId} line={lines.get(key)} isPayee={!!settle?.isPayee} />
    // 정산을 시작하기 전에도 낼 사람 줄은 'due'로 계산된다 — 시작된 매칭에서만 미정산 줄을 붙잡는다
    const due = (key: string) => table !== 'base' && lines.get(key)?.status === 'due'
    // 비회원 줄에 버튼이 여럿([링크 복사]·[수정]·[빼기] — 호스트)이면 표의 행동 열을 넓힌다 — 모든 줄과 열 제목이 같은 폭을 읽는다
    const canEditGuest = isHost && !confirmed
    const wideAction = guests.length > 0 && (canEditGuest || guests.some((g) => guestLinks?.[g.id]))
    // 명단 순서 그대로 — 긴 명단은 `MatchRosterFold`가 접는다(내 줄·미정산 줄은 늘 보인다)
    const rows = [
        ...members.map((m) => ({
            key: m.id, isMe: m.id === viewerId, due: due(m.id),
            node: (
                <MatchMemberRow
                    member={m} isMe={m.id === viewerId} action={actionOf(m)} matchId={matchId} table={table} wideAction={wideAction}
                    settle={cell(m.id)} locked={isRosterLocked(lines.get(m.id))}
                />
            ),
        })),
        ...guests.map((g) => ({
            key: g.id, isMe: false, due: due(guestKey(g.name)),
            node: (
                <MatchGuestRow
                    guest={g} canRemove={!confirmed && isMember && (isHost || g.addedBy === viewerId)}
                    table={table} settle={cell(guestKey(g.name))} locked={isRosterLocked(lines.get(guestKey(g.name)))}
                    linkPath={guestLinks?.[g.id]} wideAction={wideAction} editIn={canEditGuest ? matchType : undefined}
                />
            ),
        })),
    ]
    const canAddGuest = isMember && !confirmed && (isHost || (!closed && !isMatchFull(capacity, headcount)))

    return (
        <section id="settlement" className="scroll-mt-4 space-y-3">
            <MatchMembersHeader
                matchId={matchId} headcount={headcount} capacity={capacity} isHost={isHost} settle={settle}
                hostTools={isHost && !confirmed && (
                    <MatchHostTools
                        matchId={matchId} viewerId={viewerId} memberIds={members.map((m) => m.id)} inviteToken={inviteToken}
                        isListed={isListed} closed={closed} applicantCount={applicantCount} recentPartners={recentPartners} friends={friends}
                    />
                )}
            />
            <MatchRosterFold head={memberHead(table, wideAction)} rows={rows} hidden={foldedRosterIndexes(rows)} />
            {canAddGuest && <MatchGuestAddButton matchId={matchId} matchType={matchType} guestNames={guests.map((g) => g.name)} />}
        </section>
    )
}
