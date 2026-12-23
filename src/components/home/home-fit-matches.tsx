import { Link } from '@/components/common/app-link'
import { DataList } from '@/components/common/data-list'
import { MATCH_HEAD, MatchCard } from '@/components/matches/match-card'
import { LINK_HIT, TEXT_LINK, TYPO } from '@/lib/design/tokens'
import { isFit, sortByFit, type MatchFit } from '@/lib/matches/fit'
import type { MatchListItem } from '@/lib/queries/matches'
import { cn } from '@/lib/utils'

/** 홈에 세우는 수 — 더 보려면 [전체 보기](`/matches?sort=fit`) */
const HOME_FIT_LIMIT = 3

/**
 * 홈 「나에게 맞는 매칭」(12-23) — 내가 새로 들어갈 수 있는 공개 매칭 가운데 신호가 둘 이상 맞는 것 위 셋(맞는 신호가 많은 순 → 임박순).
 * 줄은 매칭 리스트와 같은 `MatchCard`이고 까닭은 칩이 말한다(「실력·시간 맞음」). **하나도 없으면 섹션을 그리지 않는다**(빈 안내 없음).
 */
export function HomeFitMatches({ matches, fits }: { matches: MatchListItem[]; fits: ReadonlyMap<string, MatchFit> }) {
    const fitting = sortByFit(matches.filter((m) => isFit(fits.get(m.id))), fits).slice(0, HOME_FIT_LIMIT)
    if (fitting.length === 0) return null
    return (
        <section className="space-y-3">
            <div className="flex items-baseline justify-between">
                <h2 className={TYPO.h3}>나에게 맞는 매칭</h2>
                <Link href="/matches?sort=fit" className={cn(TYPO.body2, TEXT_LINK, LINK_HIT)}>전체 보기</Link>
            </div>
            <DataList head={MATCH_HEAD} compact table label="나에게 맞는 매칭">
                {fitting.map((m) => <MatchCard key={m.id} match={m} showJoined={false} fit={fits.get(m.id)} roomy />)}
            </DataList>
        </section>
    )
}
