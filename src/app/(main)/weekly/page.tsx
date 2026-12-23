import { redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { EmptyState } from '@/components/common/empty-state'
import { MemberLabelText } from '@/components/common/member-label-text'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { HomeStat } from '@/components/home/home-stat'
import { getViewer } from '@/lib/auth/viewer'
import { formatRecord } from '@/lib/design/outcome'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { NAV_LABEL, statsHref } from '@/lib/nav-items'
import { weeklyNtrpChange } from '@/lib/notifications/labels'
import { fetchUserGames } from '@/lib/queries/games'
import { fetchUserById } from '@/lib/queries/users'
import { formatNtrp } from '@/lib/rating/display'
import { buildWeeklyReport, resolveWeek, weekRangeLabel } from '@/lib/reports/weekly'
import { cn } from '@/lib/utils'

export const metadata = { title: '주간 리포트' }

type Props = { searchParams: Promise<{ week?: string }> }

/**
 * 주간 리포트(12-23) — 한 주(월~일)에 친 게임의 전적 · NTRP 변화 · 가장 많이 함께 선 파트너. **내 것만** 본다.
 * 저장하지 않는다 — 월요일 알림과 같은 함수(`buildWeeklyReport`)가 그때그때 만든다.
 * `?week=YYYY-MM-DD`가 그 주를 고른다(알림 링크가 싣는다 — 옛 알림을 눌러도 그 주가 열린다). 없으면 지난주.
 * 메뉴에는 없다 — 입구는 알림과 내 통계의 「지난주 리포트」.
 */
export default async function WeeklyReportPage({ searchParams }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const [{ week: param }, me, games] = await Promise.all([searchParams, fetchUserById(user.id), fetchUserGames(user.id, user.id)])
    const week = resolveWeek(param)
    const report = buildWeeklyReport(games, user.id, week, me?.ntrp ?? null)
    const change = weeklyNtrpChange(report.ntrpDelta)

    return (
        <PageContainer>
            <PageHeader title="주간 리포트" info={weekRangeLabel(week)} description="월요일부터 일요일까지 친 게임입니다. 스코어 하나가 한 게임입니다" />
            {report.games === 0 ? (
                <EmptyState
                    size="md"
                    title="이 주에는 기록한 게임이 없습니다"
                    description="게임을 기록하면 한 주의 전적과 NTRP 변화가 여기에 모입니다"
                    actions={<ActionButton href="/record" size="md" variant="solid">{NAV_LABEL.record}</ActionButton>}
                />
            ) : (
                <>
                    <div className="grid grid-cols-3 gap-3">
                        <HomeStat label="게임" value={String(report.games)} />
                        <HomeStat label="전적" value={formatRecord(report.wins, report.losses, report.draws)} sub={report.winRate == null ? undefined : `승률 ${report.winRate}%`} />
                        <HomeStat
                            label="NTRP"
                            value={report.ntrpAfter == null ? '-' : formatNtrp(report.ntrpAfter, 2)}
                            sub={change?.replace('NTRP ', '')}
                        />
                    </div>
                    {report.topPartner && (
                        <div className={cn(CARD_BASE, 'flex items-center justify-between gap-3 p-4')}>
                            <div className="min-w-0">
                                <p className={TYPO.label}>가장 많이 함께 선 파트너</p>
                                <MemberLabelText label={report.topPartner.name} className={cn(TYPO.bodyStrong, 'mt-1')} />
                            </div>
                            <p className={cn(TYPO.body2, 'shrink-0 tabular-nums')}>{report.topPartner.games}게임</p>
                        </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                        <ActionButton href="/games" size="md" variant="outline">{NAV_LABEL.games}</ActionButton>
                        <ActionButton href={statsHref(user.id)} size="md" variant="outline">내 {NAV_LABEL.stats}</ActionButton>
                    </div>
                </>
            )}
        </PageContainer>
    )
}
