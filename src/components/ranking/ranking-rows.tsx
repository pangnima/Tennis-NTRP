import { Link } from '@/components/common/app-link'
import { DataList, ROW_BOX, ROW_GRID, ROW_PAD } from '@/components/common/data-list'
import { MemberLabelText } from '@/components/common/member-label-text'
import { TierEmblem } from '@/components/common/tier-emblem'
import { formatTally } from '@/lib/design/outcome'
import { TYPO } from '@/lib/design/tokens'
import { memberLabel } from '@/lib/profile/mask-name'
import { cachedRung } from '@/lib/rating/tier'
import { winRateOf } from '@/lib/stats'
import { cn } from '@/lib/utils'

/** 순위의 한 줄 — DB `get_member_rankings` · `get_club_rankings`가 같은 열을 준다. 이름은 가리기 전의 값이다(여기서 가린다) */
export type RankingRow = {
    user_id: string
    name: string
    nickname: string
    rating: number | null
    step: number | null
    games: number
    wins: number
    losses: number
}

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

/**
 * 순위 목록 — 개인 랭킹(`/ranking`)과 클럽 랭킹(클럽 화면의 「랭킹」 탭, 0159)이 같은 줄을 쓴다.
 * **티어 · 단계 + 점수**로 말하고 NTRP 숫자는 그리지 않는다(같은 값의 두 표현을 한 줄에 나란히 두지 않는다).
 * 순서는 넘겨받은 그대로다(DB가 정한다) — 여기서는 번호만 매긴다. 줄 전체가 그 회원의 통계로 가는 링크다.
 */
export function RankingRows({ rows, viewerId }: { rows: RankingRow[]; viewerId: string }) {
    return (
        <DataList head={RANK_HEAD}>
            {rows.map((r, i) => {
                const mine = r.user_id === viewerId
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
    )
}
