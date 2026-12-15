import { chipClass } from '@/components/common/chip-class'
import type { RivalEntry } from '@/lib/analytics/rival'
import type { User } from '@/types'
import { cachedRung, rungLabel, tierOfRung, TIER_STYLE } from '@/lib/rating/tier'
import { effectiveNtrp } from '@/lib/rating/display'
import { TEXT_MUTED } from '@/lib/design/tokens'
import { relativeDayLabel } from '@/lib/analytics/date-utils'
import { ProfileLink } from '@/components/common/profile-link'
import { OutcomeStrip } from '@/components/common/outcome-cell'
import { formatRecord, OUTCOME_CELL_LABEL } from '@/lib/design/outcome'

type Props = {
    rival: RivalEntry
    userMap: Map<string, User>
    today: string
}

export function RivalRow({ rival, userMap, today }: Props) {
    const user = rival.opponentUserId ? userMap.get(rival.opponentUserId) : undefined
    const name = user?.name ?? rival.opponentName ?? '?'   // user.name = 서버가 만든 「닉네임(김*수)」
    const initial = name.slice(0, 1)
    // 통계 비공개 회원은 티어를 그리지 않는다 — 티어가 곧 개인 NTRP의 구간이라 그리면 샌다(참가자 표 `NtrpTierCell`과 같은 규칙)
    const rung = user && !user.statsHidden ? cachedRung(effectiveNtrp(user), user.personalStep) : null

    return (
        <div className="space-y-2 py-1">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="size-7 rounded-full bg-muted text-foreground text-caption font-semibold flex items-center justify-center shrink-0">
                        {initial}
                    </span>
                    {user ? (
                        <ProfileLink userId={rival.opponentUserId!} className="text-body2 font-medium text-foreground hover:underline truncate">
                            {name}
                        </ProfileLink>
                    ) : (
                        <span className="text-body2 font-medium text-foreground truncate">{name}</span>
                    )}
                    {rung !== null && <span className={chipClass({ className: TIER_STYLE[tierOfRung(rung)] })}>{rungLabel(rung)}</span>}
                </div>
                <span className="text-body2 text-foreground shrink-0 tabular-nums">
                    {formatRecord(rival.wins, rival.losses, rival.draws)}
                    <span className="ml-1.5 font-semibold">{rival.winRate}%</span>
                </span>
            </div>

            {/* 승률 분할 바 */}
            <div className="flex h-1.5 rounded-full overflow-hidden bg-muted">
                <div className="bg-win-solid" style={{ width: `${rival.winRate}%` }} />
                <div className="bg-loss-solid flex-1" />
            </div>

            <div className="flex items-center justify-between gap-2">
                {/* 최근 5게임 */}
                <OutcomeStrip outcomes={rival.last5} size="micro" />
                {/* 최근 맞대결 */}
                {rival.lastOutcome && rival.lastDate && (
                    <span className={`text-caption ${TEXT_MUTED} shrink-0`}>
                        최근 <span className="text-foreground">{OUTCOME_CELL_LABEL[rival.lastOutcome]} {rival.lastScore}</span>
                        <span className="mx-1">·</span><span className="text-foreground">{relativeDayLabel(rival.lastDate, today)}</span>
                    </span>
                )}
            </div>
        </div>
    )
}
