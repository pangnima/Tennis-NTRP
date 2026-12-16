import type { ReactNode } from 'react'

import { DataList } from '@/components/common/data-list'
import { MATCH_HEAD, MatchCard } from '@/components/matches/match-card'
import { TYPO } from '@/lib/design/tokens'
import type { MatchListItem } from '@/lib/queries/matches'

/**
 * 글에 붙은 매칭 — 매칭 리스트와 **같은 한 줄**(`MatchCard`)이라 누르면 그 매칭으로 가고, 비공개면 비밀번호 팝업이 열린다.
 * 지워진 매칭은 붙임이 풀려(`match_id` set null) 여기 오지 않는다. `ask` = 비공개 매칭의 「호스트에게 쪽지로 묻기」 자리.
 */
export function PostMatchCard({ match, ask }: { match: MatchListItem; ask?: ReactNode }) {
    return (
        <section className="space-y-3">
            <h2 className={TYPO.h3}>붙인 매칭</h2>
            <DataList head={MATCH_HEAD} compact table label="붙인 매칭">
                <MatchCard match={match} />
            </DataList>
            {ask}
        </section>
    )
}
