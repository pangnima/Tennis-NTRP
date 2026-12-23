import { chipClass, CHIP_ATTENTION, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { FIT_CHIP, ROLE_LABEL, rolePillClass } from '@/lib/design/member-badges'
import { fitLabel, isFit, type MatchFit } from '@/lib/matches/fit'
import { showsClosedChip } from '@/lib/matches/when'
import type { MatchListItem } from '@/lib/queries/matches'
import { cn } from '@/lib/utils'

/**
 * 목록 줄의 상태 칩 — **예외만** 단다. 「확정 전」·「모집 중」은 기본이라 말하지 않는다.
 * **호스트**(내가 만든 매칭 — 참가자 표·경기 결과와 같은 칩, 12-10: 줄 배경을 칠하지 않고 칩으로 말한다) ·
 * 확정됨 | 모집 마감(호스트가 마감했거나 **정원이 찼다**(0104) · 공개 매칭은 경기가 시작했을 때도 — `showsClosedChip`) · 참가 중(남이 만든 매칭, [전체]만) · 신청 중.
 * 비공개는 칩이 아니라 제목 앞 자물쇠.
 * **맞음 칩**(12-23) — 내가 새로 들어갈 수 있는 공개 매칭이 내 실력 · 시간 · 코트 가운데 둘 이상과 맞으면 까닭을 말한다
 * (「실력·시간 맞음」 — `lib/matches/fit.ts`). 그런 매칭에는 위의 칩들이 없다(호스트 · 참가 · 신청 · 마감이 아닌 매칭만 후보다).
 */
export function MatchStatusChips({ match, showJoined, fit }: { match: MatchListItem; showJoined: boolean; fit?: MatchFit }) {
    const chip = chipClass()
    return (
        <>
            {match.hosted && <span className={rolePillClass('host')}>{ROLE_LABEL.host}</span>}
            {match.confirmedAt
                ? <span className={cn(chip, CHIP_NEUTRAL)}>확정됨</span>
                : showsClosedChip(match, new Date(), match.memberCount) && <span className={cn(chip, CHIP_NEUTRAL)}>모집 마감</span>}
            {!match.hosted && showJoined && match.joined && <span className={cn(chip, 'border-self/40 text-self')}>참가 중</span>}
            {match.applied && !match.joined && <span className={cn(chip, CHIP_ATTENTION)}>신청 중</span>}
            {isFit(fit) && <span className={FIT_CHIP}>{fitLabel(fit)}</span>}
        </>
    )
}
