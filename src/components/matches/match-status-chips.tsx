import { chipClass, CHIP_ATTENTION, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { ROLE_LABEL, rolePillClass } from '@/lib/design/member-badges'
import { isMatchFull } from '@/lib/matches/fee'
import type { MatchListItem } from '@/lib/queries/matches'
import { cn } from '@/lib/utils'

/**
 * 목록 줄의 상태 칩 — **예외만** 단다. 「진행 중」·「모집 중」은 기본이라 말하지 않는다.
 * **호스트**(내가 만든 매칭 — 참가자 표·경기 결과와 같은 칩, 12-10: 줄 배경을 칠하지 않고 칩으로 말한다) ·
 * 확정됨 | 모집 마감(호스트가 마감했거나 **정원이 찼다**, 0104) · 참가 중(남이 만든 매칭, [전체]만) · 신청 중.
 * 비공개는 칩이 아니라 제목 앞 자물쇠.
 */
export function MatchStatusChips({ match, showJoined }: { match: MatchListItem; showJoined: boolean }) {
    const chip = chipClass()
    return (
        <>
            {match.hosted && <span className={rolePillClass('host')}>{ROLE_LABEL.host}</span>}
            {match.confirmedAt
                ? <span className={cn(chip, CHIP_NEUTRAL)}>확정됨</span>
                : (match.closedAt || isMatchFull(match.capacity, match.memberCount)) && <span className={cn(chip, CHIP_NEUTRAL)}>모집 마감</span>}
            {!match.hosted && showJoined && match.joined && <span className={cn(chip, 'border-self/40 text-self')}>참가 중</span>}
            {match.applied && !match.joined && <span className={cn(chip, CHIP_ATTENTION)}>신청 중</span>}
        </>
    )
}
