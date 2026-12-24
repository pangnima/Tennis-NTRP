import { ActionButton } from '@/components/common/action-button'
import { EmptyState } from '@/components/common/empty-state'
import { MatchListSection } from '@/components/matches/match-list-section'
import { CLUB_MATCHES_EMPTY, clubMatchNewHref } from '@/lib/clubs/club'
import { splitMatchesByEnd } from '@/lib/matches/when'
import type { MatchListItem } from '@/lib/queries/matches'

/**
 * 클럽의 매칭 탭(0152) — 꼬리표가 이 클럽인 매칭을 「예정된 매칭」(임박순) / 「지난 매칭」(최근순)으로. 매칭 리스트의 [내 매칭]과 같은 조각이다.
 * 매칭은 제자리(`/matches/[id]`)에 산다 — 여기는 모아 보는 창이고, 줄을 누르면 매칭 화면으로 간다.
 * [클럽 매칭 만들기]는 클럽 회원 누구나 — 매칭 만들기 폼이 공개 범위를 「클럽 회원만 │ 전체 공개」로 바꿔 연다.
 */
export function ClubMatches({ clubId, matches }: { clubId: string; matches: MatchListItem[] }) {
    if (matches.length === 0) {
        return (
            <EmptyState
                size="md" title={CLUB_MATCHES_EMPTY.title} description={CLUB_MATCHES_EMPTY.description}
                actions={<ActionButton href={clubMatchNewHref(clubId)} variant="solid" size="md">+ 클럽 매칭 만들기</ActionButton>}
            />
        )
    }
    const { upcoming, past } = splitMatchesByEnd(matches)
    return (
        <div className="space-y-8">
            <MatchListSection
                title="예정된 매칭" matches={upcoming} empty="예정된 매칭이 없습니다" showJoined
                action={<ActionButton href={clubMatchNewHref(clubId)} variant="solid" size="sm">+ 클럽 매칭 만들기</ActionButton>}
            />
            {past.length > 0 && <MatchListSection title="지난 매칭" matches={past} showJoined />}
        </div>
    )
}
