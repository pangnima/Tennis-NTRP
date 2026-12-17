import { Link } from '@/components/common/app-link'
import { redirect } from 'next/navigation'

import { DataList, ROW_BOX, ROW_GRID, ROW_PAD } from '@/components/common/data-list'
import { EmptyState } from '@/components/common/empty-state'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { TierEmblem } from '@/components/common/tier-emblem'
import { formatTally } from '@/lib/design/outcome'
import { TYPO } from '@/lib/design/tokens'
import { rankingGapText, RANKING_MIN_GAMES } from '@/lib/games/milestones'
import { summarizeGames } from '@/lib/games/summary'
import { NAV_LABEL } from '@/lib/nav-items'
import { fetchUserGames } from '@/lib/queries/games'
import { fetchUserById } from '@/lib/queries/users'
import { cachedRung } from '@/lib/rating/tier'
import { winRateOf } from '@/lib/stats'
import { getViewer } from '@/lib/auth/viewer'
import { createClient } from '@/lib/supabase/server'
import { memberLabel } from '@/lib/profile/mask-name'
import { MemberLabelText } from '@/components/common/member-label-text'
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

// 마지막 칸 = 아이콘 + 가장 긴 이름(「다이아몬드 2」) + 「99P」가 한 줄에 서는 고정 폭(이름 + 별 셋 + 점수, 실측 최대 약 156px)
const RANK_COLS = '@4xl:grid-cols-[3rem_minmax(0,1fr)_4.5rem_4.5rem_4.5rem_11rem]'
const RANK_HEAD = { cols: RANK_COLS, labels: ['순위', '회원', '게임', '승', '승률', '티어 · 점수'] } as const
const CARD_ONLY = '@max-4xl:rounded-lg @max-4xl:border @max-4xl:border-border @max-4xl:bg-card @max-4xl:px-4 @max-4xl:py-3'
/** 숫자 칸 — 표 모드에서만 따로 선다(카드 모드는 이름 아래 한 줄로 합쳐 말한다) */
const NUM = cn(TYPO.body2, 'hidden tabular-nums @4xl:block')
/** 카드에서는 16px 굵게, 표에서는 14px */
const STRONG = cn(TYPO.bodyStrong, 'tabular-nums @4xl:text-body2 @4xl:font-medium')

/** 티어 · 점수 한 칸(「다이아몬드 2 95P」) — 표에서는 마지막 열, 카드에서는 이름 줄 오른쪽. 값이 없으면 「-」 */
function RankTier({ rating, step, className }: { rating: number | null; step: number | null; className?: string }) {
    if (rating == null) return <span className={cn(STRONG, className)}>-</span>
    const value = Number(rating)
    return <TierEmblem rating={value} rung={cachedRung(value, step)} size={20} showProvisional={false} className={cn('shrink-0', className)} />
}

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
            <PageHeader title={NAV_LABEL.ranking} description={`${MIN_GAMES}게임 이상 뛴 회원의 티어 순위입니다. 스코어 하나가 한 게임입니다`} />
            <LinkTabs items={TABS} activeKey={kind} ariaLabel="랭킹 종목" />
            {myNote && <p className={cn(TYPO.body2Muted, 'px-1')}>{myNote}</p>}
            {rows.length === 0 ? (
                <EmptyState size="md" title="아직 순위에 오른 회원이 없습니다" description={`${MIN_GAMES}게임을 채우면 순위에 오릅니다`} />
            ) : (
                <DataList head={RANK_HEAD}>
                    {rows.map((r, i) => {
                        const mine = r.user_id === user.id
                        // 승률은 앱 전체와 같은 정의 — 승 ÷ (승 + 패), 무승부는 분모에 넣지 않는다(0117)
                        const rate = winRateOf(r.wins, r.losses) ?? 0
                        const tally = { games: r.games, wins: r.wins, losses: r.losses, draws: r.games - r.wins - r.losses }
                        return (
                            <Link
                                key={r.user_id}
                                href={`/profile/${r.user_id}`}
                                aria-current={mine ? 'true' : undefined}
                                className={cn(
                                    'flex items-center gap-3 transition-colors hover:bg-muted/50',
                                    CARD_ONLY, ROW_GRID, ROW_PAD, ROW_BOX, RANK_COLS, mine && 'bg-self/5',
                                )}
                            >
                                <span className={cn(STRONG, 'w-8 shrink-0 text-center @4xl:w-auto @4xl:text-left')}>{i + 1}</span>
                                <span className="min-w-0 flex-1 @4xl:contents">
                                    {/* 카드에서는 이름 줄 오른쪽에 티어 · 점수 — 옆 칸에 두면 그 폭만큼 전적 줄이 두 줄로 접힌다 */}
                                    <span className="flex items-center justify-between gap-2 @4xl:contents">
                                        <span className={cn(STRONG, 'flex min-w-0', mine && 'font-semibold')}>
                                            {/* 「닉네임(김*수)」(12-15 밤) — 나는 실명 */}
                                            <MemberLabelText label={memberLabel({ name: r.name, nickname: r.nickname }, { self: mine })} />
                                            {mine && <span className="shrink-0">&nbsp;(나)</span>}
                                        </span>
                                        <RankTier rating={r.rating} step={r.step} className="@4xl:hidden" />
                                    </span>
                                    <span className={cn(TYPO.body2, 'block tabular-nums @4xl:hidden')}>{formatTally(tally)} · 승률 {rate}%</span>
                                </span>
                                <span className={NUM}>{r.games}</span>
                                <span className={NUM}>{r.wins}</span>
                                <span className={NUM}>{rate}%</span>
                                <RankTier rating={r.rating} step={r.step} className="hidden @4xl:inline-flex" />
                            </Link>
                        )
                    })}
                </DataList>
            )}
        </PageContainer>
    )
}
