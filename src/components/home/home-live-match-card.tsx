import { ActionButton } from '@/components/common/action-button'
import { chipClass } from '@/components/common/chip-class'
import { getMatchTypeBadgeClass, MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { SURFACE_LABELS } from '@/lib/design/surface'
import { CARD_EMPHASIS, TYPO } from '@/lib/design/tokens'
import { formatCourt } from '@/lib/matches/court'
import { formatHeadcount } from '@/lib/matches/fee'
import { displayMatchTitle } from '@/lib/matches/title'
import { formatMatchWhen } from '@/lib/matches/when'
import { NAV_LABEL, RECORD_PATH } from '@/lib/nav-items'
import type { MatchListItem } from '@/lib/queries/matches'
import { cn } from '@/lib/utils'

/**
 * 홈의 **「현재 진행 중인 매칭」** 한 장(12-15 오너 요청) — 지금 치는 매칭이 있는 동안만, 진입 카드 바로 아래에 선다.
 * 종목 · 일시 · 방 제목 · 코트 · 인원을 말하고, 버튼은 둘: [게임 기록하기](그 매칭의 보드로 — `/record`가 같은 규칙으로 고른다) · [매칭룸].
 * 어느 매칭인지는 `splitHomeMatches` → `pickLiveMatch`가 정한다 — 하단 기록 시트 · `/record` · 달력과 같은 매칭을 가리킨다.
 * 연달아 잡힌 매칭이면 **가장 최근에 시작한 하나**만 선다(앞 매칭은 달력의 그날 줄 「진행 중인 매칭」에서 연다).
 */
export function HomeLiveMatchCard({ match }: { match: MatchListItem }) {
    const place = [formatCourt(match.courtName, match.courtNo), match.surface && SURFACE_LABELS[match.surface]].filter(Boolean).join(' · ') || '장소 미정'

    return (
        <section className="space-y-3">
            <h2 className={TYPO.h3}>현재 진행 중인 매칭</h2>
            <div className={cn(CARD_EMPHASIS, 'space-y-3 p-4')}>
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={cn(chipClass(), getMatchTypeBadgeClass(match.matchType))}>{MATCH_TYPE_LABELS[match.matchType]}</span>
                        <span className={cn(TYPO.body2, 'tabular-nums')}>{formatMatchWhen(match)}</span>
                    </div>
                    <p className={cn(TYPO.bodyStrong, 'break-keep wrap-anywhere')}>{displayMatchTitle(match)}</p>
                    <p className={cn(TYPO.body2Muted, 'truncate')}>{[place, formatHeadcount(match.memberCount, match.capacity)].join(' · ')}</p>
                </div>
                <div className="flex gap-2">
                    <ActionButton href={RECORD_PATH} size="lg" variant="solid" className="min-w-0 flex-1">{NAV_LABEL.record}</ActionButton>
                    <ActionButton href={`/matches/${match.id}`} size="lg" variant="outline">매칭룸</ActionButton>
                </div>
            </div>
        </section>
    )
}
