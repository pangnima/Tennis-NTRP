'use client'

import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { MatchApplyButton } from '@/components/matches/match-apply-button'
import { MatchJoinButton } from '@/components/matches/match-join-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { deleteMatchAction, leaveMatchAction, removeMatchMemberAction } from '@/lib/actions/matches'
import { withHonorific } from '@/lib/profile/nickname'

/**
 * 매칭 상세의 행동 — **버튼은 자기가 다루는 것 옆에 놓인다**.
 *   · 제목 오른쪽(`MatchHeaderActions`, 36px): 매칭 자체 — 호스트의 [수정](+ 스코어가 없을 때 [매칭 삭제]) ·
 *     공개 매칭 비참가자의 [참가 신청]/[신청 취소](비공개 매칭은 본문의 비밀번호 카드가 입구다) ·
 *     「클럽 회원만」 매칭(0152)의 클럽 회원은 [참가](신청 없이 바로 — `MatchJoinButton`)
 *   · 게임 보드 아래(`MatchConfirmBar`): 기록 — 호스트의 [최종 확정](12-17에 머리에서 옮겼다 — 스코어를 넣는 자리 옆에)
 *   · 「참가자」 제목 옆(`MatchHostTools`, 32px): 호스트만 — [모집 마감]/[마감 해제] · [회원 초대] · [초대 링크 복사] · [비밀번호 변경]
 *   · 참가자 표의 줄(32px): 내 줄 [나가기] · 호스트가 보는 남의 줄 [내보내기]
 * 한 줄에 놓인 버튼은 높이가 같다. 위계는 모양(노란 채움 / 테두리 / 빨강)으로만 만든다.
 */

/** scoredCount = 스코어가 들어간 게임 수 — 예정 게임은 확정·삭제 판정에서 세지 않는다(DB와 같은 눈높이) */
type HeaderProps = {
    matchId: string
    isHost: boolean
    isMember: boolean
    isListed: boolean
    confirmed: boolean
    scoredCount: number
    /** 내가 이 매칭에 참가 신청을 해 두었나(공개 매칭 비참가자) */
    hasApplied: boolean
    /** 모집이 닫혔다 — 호스트의 모집 마감 · 정원 · 공개 매칭은 경기 시작도(`showsClosedChip`) */
    applicationClosed: boolean
    /** 「클럽 회원만」 매칭(0152) — 이 화면을 보는 비참가자는 클럽 회원이다(RLS). 신청이 아니라 [참가]로 바로 들어온다 */
    clubOnly?: boolean
}

/**
 * 제목 오른쪽 — 목록 화면의 [+ 매칭 만들기]와 같은 자리, 같은 크기(md).
 * 호스트는 [수정], 그리고 스코어 있는 게임이 없을 때만 [매칭 삭제](DB `delete_match`도 스코어가 있으면 막는다).
 * **[최종 확정]은 여기 없다**(12-17) — 게임 보드 아래 「기록 마무리」 줄(`MatchConfirmBar`)로 옮겼다. 머리의 [수정] 옆에
 * 같은 모양으로 서 있어 스코어를 넣은 호스트가 찾지 못했고, 「게임 기록하기」 화면에는 아예 없었다.
 * 확정 뒤에는 아무 버튼도 없다 — 확정은 되돌릴 수 없다(0118, 지난 기록이 랭킹을 뒤늦게 흔들지 않게).
 */
export function MatchHeaderActions({ matchId, isHost, isMember, isListed, confirmed, scoredCount, hasApplied, applicationClosed, clubOnly }: HeaderProps) {
    const run = useActionRun()

    if (!isMember) {
        if (confirmed || !isListed) return null
        if (clubOnly) return <MatchJoinButton matchId={matchId} closed={applicationClosed} />
        return <MatchApplyButton matchId={matchId} hasApplied={hasApplied} closed={applicationClosed} />
    }
    if (!isHost || confirmed) return null
    // 확정 전 호스트: [수정](매칭 정보 수정 화면) + 스코어가 없으면 [매칭 삭제]
    return (
        <div className="flex flex-wrap items-center gap-2">
            <ActionButton href={`/matches/${matchId}/edit`} size="md">수정</ActionButton>
            {scoredCount === 0 && (
                <ConfirmButton
                    size="md" variant="dangerFill" tone="destructive" title="매칭을 삭제할까요?" confirmLabel="삭제"
                    description="참가자에게 삭제 알림이 가고, 짜 둔 대진과 참가 신청도 함께 지워집니다. 되돌릴 수 없습니다."
                    onConfirm={() => run(() => deleteMatchAction(matchId), '/matches')}
                >
                    매칭 삭제
                </ConfirmButton>
            )}
        </div>
    )
}

/** 참가자 표의 내 줄 — 호스트가 아닌 참가자의 [나가기]. 스코어가 들어간 게임은 남고, 내가 든 예정 게임은 지워진다(0134). `disabled` = 정산 완료된 사람(0122) */
export function MatchLeaveButton({ matchId, disabled }: { matchId: string; disabled?: boolean }) {
    const run = useActionRun()
    return (
        <ConfirmButton
            size="sm" variant="danger" tone="destructive" title="매칭에서 나갈까요?" confirmLabel="나가기" disabled={disabled}
            description="내가 든 예정 게임(스코어 없음)은 함께 지워집니다. 스코어가 들어간 게임은 그대로 남습니다."
            onConfirm={() => run(() => leaveMatchAction(matchId), '/matches')}
        >
            나가기
        </ConfirmButton>
    )
}

/** 호스트가 보는 남의 줄 — [내보내기]. 스코어가 들어간 게임은 그 사람의 전적이라 남고, 그 사람이 든 예정 게임은 지워진다(0134) */
export function MatchRemoveButton({ matchId, userId, name, disabled }: { matchId: string; userId: string; name: string; disabled?: boolean }) {
    const run = useActionRun()
    return (
        <ConfirmButton
            size="sm" variant="danger" tone="destructive" title={`${withHonorific(name)}을 내보낼까요?`} confirmLabel="내보내기" disabled={disabled}
            description="매칭 명단에서 빠지고 알림이 갑니다. 이 회원이 든 예정 게임(스코어 없음)은 함께 지워지고, 스코어가 들어간 게임은 그대로 남습니다."
            onConfirm={() => run(() => removeMatchMemberAction(matchId, userId))}
        >
            내보내기
        </ConfirmButton>
    )
}
