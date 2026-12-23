import { HomeStat } from '@/components/home/home-stat'
import { HomeStringCard } from '@/components/home/home-string-card'
import { NtrpLastChange } from '@/components/home/ntrp-last-change'
import { TYPO } from '@/lib/design/tokens'
import { milestoneText, nextMilestone } from '@/lib/games/milestones'
import type { RacketView } from '@/lib/rackets/view'
import { formatNtrp } from '@/lib/rating/display'
import { cn } from '@/lib/utils'

type Props = {
    games: number
    winRate: number | null
    rating: number | null
    /** 마지막 게임이 NTRP를 움직인 만큼 */
    lastDelta: number | null
    /** 주력 라켓의 줄 상태 — 없으면 스트링 줄도 없다 */
    stringView: RacketView | null
}

/**
 * 홈의 숫자 영역 — 숫자 셋(게임 · 승률 · NTRP) + 그 아래 **스트링 줄**(12-24 — 주력 라켓이 있으면 늘) + 다음 목표 한 줄.
 * 숫자 셋은 게임이 1건이라도 있을 때, 스트링 줄은 라켓이 있을 때 선다 — 둘 다 없으면 영역이 없다.
 */
export function HomeNumbers({ games, winRate, rating, lastDelta, stringView }: Props) {
    if (games === 0 && !stringView) return null
    const milestone = games > 0 ? nextMilestone(games) : null
    return (
        <div className="space-y-2">
            {games > 0 && (
                <div className="grid grid-cols-3 gap-3">
                    <HomeStat label="게임" value={String(games)} />
                    <HomeStat label="승률" value={winRate == null ? '-' : `${winRate}%`} />
                    <HomeStat label="NTRP" value={rating == null ? '-' : formatNtrp(rating, 2)} sub={lastDelta == null ? undefined : <NtrpLastChange delta={lastDelta} />} />
                </div>
            )}
            {stringView && <HomeStringCard view={stringView} />}
            {milestone && <p className={cn(TYPO.body2Muted, 'px-1')}>{milestoneText(milestone)}</p>}
        </div>
    )
}
