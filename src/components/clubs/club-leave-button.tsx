'use client'

import { ConfirmButton } from '@/components/common/confirm-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { leaveClubAction } from '@/lib/actions/clubs'
import { CLUBS_PATH, leaveClubConfirm, type ClubRole } from '@/lib/clubs/club'

/**
 * [클럽 나가기] — 한 번 묻는다. 나가면 무슨 일이 생기는지는 내 역할 · 남은 인원이 정한다(`leaveClubConfirm`):
 * 클럽장이면 가장 오래된 운영진(없으면 회원)이 잇고, 마지막 한 명이면 클럽이 닫힌다. 나간 뒤에는 클럽 목록으로 간다.
 */
export function ClubLeaveButton({ clubId, role, memberCount }: { clubId: string; role: ClubRole; memberCount: number }) {
    const run = useActionRun()
    return (
        <ConfirmButton size="md" tone="destructive" {...leaveClubConfirm(role, memberCount)} onConfirm={() => run(() => leaveClubAction(clubId), CLUBS_PATH)}>
            클럽 나가기
        </ConfirmButton>
    )
}
