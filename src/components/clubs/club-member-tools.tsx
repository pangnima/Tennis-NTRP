'use client'

import { useRef, useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { actionButtonClass } from '@/components/common/action-button-class'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { useNavigate } from '@/components/common/navigation-feedback'
import { ReportDialog } from '@/components/common/report-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { leaveClubAction, setClubMutedAction } from '@/lib/actions/clubs'
import { CLUB_MUTE_DONE, CLUB_MUTE_LABEL, CLUBS_PATH, clubEditHref, leaveClubConfirm, type ClubRole } from '@/lib/clubs/club'
import { notify } from '@/lib/feedback/notify'

type Props = {
    clubId: string
    role: ClubRole
    memberCount: number
    /** 내가 이 클럽의 알림을 껐는가(0159) — 서버가 본 값 */
    muted: boolean
    /** [신고]를 낼 자리인가 — 이름 · 소개를 적는 클럽장과 이미 숨긴 클럽에는 없다 */
    reportable: boolean
}

/** 메뉴 항목 — `MemberMenu`와 같은 모양(글자만 · 손가락 기기에서 44px) */
const ITEM = 'cursor-pointer px-3 py-2 text-body2 pointer-coarse:min-h-11'

/**
 * 클럽 머리의 버튼들(클럽 회원) — [클럽 수정](클럽장) · [알림 끄기] ↔ [알림 켜기](0159) · [클럽 나가기] · [신고].
 * [초대 링크]는 옆에 따로 선다(`ClubInviteDialog` — 호출부).
 *
 * **좁은 화면은 하나의 「⋯ 더보기」 메뉴로 접는다** — 390px에서 버튼 넷이 한 줄에 서지 않는다(`MatchHostTools`와 같은 방식).
 * 여는 팝업(나가기 확인 · 신고)은 한 벌만 두고 두 자리(버튼 · 메뉴 항목)가 함께 연다.
 *
 * 알림 끄기는 **누르는 즉시 바뀌고** 실패하면 되돌린다. 끄면 받지 않는 것은 이 클럽의 새 매칭 · 새 공지 둘뿐이고,
 * 끈 사실은 나만 안다(다른 클럽 회원에게 보이지 않는다).
 */
export function ClubMemberTools({ clubId, role, memberCount, muted: initial, reportable }: Props) {
    const run = useActionRun()
    const navigate = useNavigate()
    const [muted, setMuted] = useState(initial)
    const [, startTransition] = useTransition()
    const [leaving, setLeaving] = useState(false)
    const [reporting, setReporting] = useState(false)
    // 메뉴 항목이 연 팝업은 돌아갈 항목이 이미 사라진다 — 닫은 뒤 포커스는 메뉴 버튼으로(버튼이 연 팝업은 그 버튼으로 저절로 돌아온다)
    const menuButton = useRef<HTMLButtonElement>(null)
    const [fromMenu, setFromMenu] = useState(false)

    function toggleMute() {
        const next = !muted
        setMuted(next)
        startTransition(async () => {
            const failed = await run(() => setClubMutedAction(clubId, next))
            if (failed) {
                setMuted(!next)
                return notify.info(failed)
            }
            notify.success(next ? CLUB_MUTE_DONE.muted : CLUB_MUTE_DONE.unmuted)
        })
    }

    const open = (show: (open: boolean) => void, menu: boolean) => { setFromMenu(menu); show(true) }
    const muteLabel = muted ? CLUB_MUTE_LABEL.off : CLUB_MUTE_LABEL.on

    return (
        <>
            {/* 넓은 화면 — 버튼이 제자리에 그대로 */}
            <div className="hidden items-center gap-2 md:flex">
                {role === 'owner' && <ActionButton href={clubEditHref(clubId)} size="md">클럽 수정</ActionButton>}
                <ActionButton size="md" onClick={toggleMute}>{muteLabel}</ActionButton>
                <ActionButton size="md" onClick={() => open(setLeaving, false)}>클럽 나가기</ActionButton>
                {reportable && <ActionButton size="md" variant="ghost" aria-label="클럽 신고" onClick={() => open(setReporting, false)}>신고</ActionButton>}
            </div>

            {/* 좁은 화면 — 하나의 「⋯ 더보기」 메뉴로 접는다 */}
            <div className="md:hidden">
                <DropdownMenu>
                    <DropdownMenuTrigger ref={menuButton} aria-label="클럽 더보기" className={actionButtonClass({ size: 'md' })}>
                        ⋯ 더보기
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-auto min-w-40">
                        {role === 'owner' && <DropdownMenuItem className={ITEM} onClick={() => navigate(clubEditHref(clubId))}>클럽 수정</DropdownMenuItem>}
                        <DropdownMenuItem className={ITEM} onClick={toggleMute}>{muteLabel}</DropdownMenuItem>
                        <DropdownMenuItem className={ITEM} variant="destructive" onClick={() => open(setLeaving, true)}>클럽 나가기</DropdownMenuItem>
                        {reportable && <DropdownMenuItem className={ITEM} onClick={() => open(setReporting, true)}>신고</DropdownMenuItem>}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <ConfirmDialog
                open={leaving} onOpenChange={setLeaving} finalFocus={fromMenu ? menuButton : undefined} tone="destructive"
                {...leaveClubConfirm(role, memberCount)} onConfirm={() => run(() => leaveClubAction(clubId), CLUBS_PATH)}
            />
            <ReportDialog kind="club" targetId={clubId} open={reporting} onOpenChange={setReporting} />
        </>
    )
}
