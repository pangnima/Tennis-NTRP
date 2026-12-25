import { redirect } from 'next/navigation'

import { EmptyState } from '@/components/common/empty-state'
import { RecordHubTabs } from '@/components/common/hub-tabs'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { RankingRows } from '@/components/ranking/ranking-rows'
import { getViewer } from '@/lib/auth/viewer'
import { TYPO } from '@/lib/design/tokens'
import { rankingGapText, RANKING_MIN_GAMES } from '@/lib/games/milestones'
import { summarizeGames } from '@/lib/games/summary'
import { NAV_LABEL } from '@/lib/nav-items'
import { fetchUserGames } from '@/lib/queries/games'
import { fetchUserById } from '@/lib/queries/users'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'

export const metadata = { title: NAV_LABEL.ranking }

type Props = { searchParams: Promise<{ kind?: string }> }

/** 순위에 오르는 최소 게임 수 — 한두 게임의 우연으로 맨 위에 서지 않게 */
const MIN_GAMES = RANKING_MIN_GAMES

const TABS = [
    { key: 'all', label: '전체', href: '/ranking' },
    { key: 'singles', label: '단식', href: '/ranking?kind=singles' },
    { key: 'doubles', label: '복식', href: '/ranking?kind=doubles' },
]

/** 순위에 없는 나에게 건네는 한 줄. 게임을 채웠는데 없으면(100위 밖) 말하지 않는다 */
async function myRankingNote(userId: string, kind: 'all' | 'singles' | 'doubles'): Promise<string | null> {
    const [me, games] = await Promise.all([fetchUserById(userId), fetchUserGames(userId, userId)])
    if (me?.statsHidden) return '통계를 비공개로 두어 순위에 오르지 않습니다'
    const mine = games.filter((g) => kind === 'all' || (kind === 'singles') === (g.matchType === 'singles'))
    return rankingGapText(summarizeGames(mine, userId).games)
}

/**
 * 개인 랭킹 — **티어 · 단계 + 점수**로 말한다(「골드 2 84P」). 순서는 지키고 있는 칸 → 경기로 움직인 NTRP의 내림차순(0123)이라 「티어 → 단계 → 점수」 순서와 언제나 같고
 * (강등 완충 중인 「플래티넘 1 0P」는 값이 조금 높은 「골드 3 94P」보다 위다),
 * NTRP 숫자 자체는 여기 그리지 않는다(숫자 = NTRP는 홈·통계, 랭킹 = 티어 + 점수 — 같은 값의 두 표현을 한 줄에 나란히 두지 않는다).
 * 탭은 "그 종목을 몇 게임 뛰었나"로 명단을 가른다(값은 종목을 가리지 않는 하나다). 통계를 비공개로 둔 회원은 오르지 않는다.
 * 줄은 `RankingRows`가 그린다 — 클럽 화면의 「랭킹」 탭(0159)과 같은 줄이다.
 */
export default async function RankingPage({ searchParams }: Props) {
    const supabase = await createClient()
    const user = await getViewer()
    if (!user) redirect('/login')

    const { kind: raw } = await searchParams
    const kind = raw === 'singles' || raw === 'doubles' ? raw : 'all'
    const { data } = await supabase.rpc('get_member_rankings', { p_kind: kind, p_min_games: MIN_GAMES, p_limit: 100 })
    const rows = data ?? []
    // 내가 목록에 없으면 이유를 한 줄로 — 그 탭의 게임이 모자라거나(남은 게임 수), 통계를 비공개로 두었거나
    const myNote = rows.some((r) => r.user_id === user.id) ? null : await myRankingNote(user.id, kind)

    return (
        <PageContainer>
            <PageHeader title={NAV_LABEL.ranking} tabs={<RecordHubTabs active="ranking" userId={user.id} />} description={`${MIN_GAMES}게임 이상 뛴 회원의 티어 순위입니다. 스코어 하나가 한 게임입니다`} />
            <LinkTabs items={TABS} activeKey={kind} ariaLabel="랭킹 종목" />
            {myNote && <p className={cn(TYPO.body2Muted, 'px-1')}>{myNote}</p>}
            {rows.length === 0 ? (
                <EmptyState size="md" title="아직 순위에 오른 회원이 없습니다" description={`${MIN_GAMES}게임을 채우면 순위에 오릅니다`} />
            ) : (
                <RankingRows rows={rows} viewerId={user.id} />
            )}
        </PageContainer>
    )
}
