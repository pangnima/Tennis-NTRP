import { EmptyState } from '@/components/common/empty-state'
import { LinkSegments } from '@/components/common/link-segments'
import { RankingRows } from '@/components/ranking/ranking-rows'
import {
    CLUB_RANKING_EMPTY, CLUB_RANKING_KINDS, CLUB_RANKING_PERIODS, clubRankingHref, clubRankingNote,
    type ClubRankingKind, type ClubRankingPeriod,
} from '@/lib/clubs/ranking'
import { TYPO } from '@/lib/design/tokens'
import type { ClubRankingRow } from '@/lib/queries/clubs'
import { cn } from '@/lib/utils'

type Filter = { clubId: string; kind: ClubRankingKind; period: ClubRankingPeriod }

/**
 * 랭킹 탭의 거르기(0159) — 탭 줄 오른쪽에 서는 토글 둘: 종목(전체 │ 단식 │ 복식) · 기간(전체 │ 이번 달).
 * 주소가 상태다. 한 축을 바꿔도 다른 축은 그대로 남는다.
 */
export function ClubRankingFilters({ clubId, kind, period }: Filter) {
    return (
        <>
            <LinkSegments
                ariaLabel="랭킹 종목" activeKey={kind}
                items={CLUB_RANKING_KINDS.map((k) => ({ key: k.key, label: k.label, href: clubRankingHref(clubId, k.key, period) }))}
            />
            <LinkSegments
                ariaLabel="랭킹 기간" activeKey={period}
                items={CLUB_RANKING_PERIODS.map((p) => ({ key: p.key, label: p.label, href: clubRankingHref(clubId, kind, p.key) }))}
            />
        </>
    )
}

/**
 * 클럽 화면의 「랭킹」 탭(0159) — 클럽 회원끼리의 순위. 줄은 개인 랭킹과 같다(`RankingRows` — 티어 · 점수로 말한다).
 * 「기간 전체」는 티어 순(5게임 이상), 「이번 달」은 그달에 친 게임의 승 → 승률 → 게임 수 순(1게임 이상) — 순서는 DB가 정한다.
 */
export function ClubRanking({ rows, viewerId, period }: { rows: ClubRankingRow[]; viewerId: string; period: ClubRankingPeriod }) {
    return (
        <section aria-label="클럽 랭킹" className="space-y-3">
            <p className={cn(TYPO.body2Muted, 'px-1 break-keep')}>{clubRankingNote(period)}</p>
            {rows.length === 0
                ? <EmptyState size="md" {...CLUB_RANKING_EMPTY[period]} />
                : <RankingRows rows={rows} viewerId={viewerId} />}
        </section>
    )
}
