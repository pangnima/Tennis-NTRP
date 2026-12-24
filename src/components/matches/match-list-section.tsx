import type { ReactNode } from 'react'

import { DataList } from '@/components/common/data-list'
import { MATCH_HEAD, MatchCard } from '@/components/matches/match-card'
import { TYPO } from '@/lib/design/tokens'
import type { MatchListItem } from '@/lib/queries/matches'
import { cn } from '@/lib/utils'

type Props = {
    title: string
    matches: MatchListItem[]
    /** 비었을 때의 한 줄 — 없으면 빈 섹션을 그리지 않는 쪽(부르는 곳)이 맡는다 */
    empty?: string
    /** 「참가 중」 칩 — 내 매칭 탭은 전부 참가 중이라 끈다. 클럽의 매칭 탭은 켠다(참가하지 않은 매칭이 섞인다) */
    showJoined?: boolean
    /** 제목 오른쪽 — 이 목록에 더하는 버튼(클럽의 [클럽 매칭 만들기]) */
    action?: ReactNode
}

/**
 * 매칭 목록의 한 섹션 — 제목 「예정된 매칭 3건」 + 제 표. 비었으면 표 대신 한 줄.
 * 매칭 리스트의 [내 매칭]과 클럽 화면의 매칭 탭(0152)이 같이 쓴다 — 둘 다 「예정된 매칭」(임박순) / 「지난 매칭」(최근순)으로 가른다.
 */
export function MatchListSection({ title, matches, empty, showJoined = false, action }: Props) {
    return (
        <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h2 className={cn(TYPO.h3, 'flex items-baseline gap-2')}>
                    {title}
                    <span className={cn(TYPO.caption, 'tabular-nums')}>{matches.length}건</span>
                </h2>
                {action}
            </div>
            {matches.length === 0
                ? <p className={TYPO.caption}>{empty}</p>
                : (
                    <DataList head={MATCH_HEAD} compact table label="매칭 목록">
                        {matches.map((m) => <MatchCard key={m.id} match={m} showJoined={showJoined} />)}
                    </DataList>
                )}
        </section>
    )
}
