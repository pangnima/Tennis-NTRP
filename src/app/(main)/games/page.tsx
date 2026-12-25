import { Fragment } from 'react'
import { redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { DataList, DataListGroupLabel } from '@/components/common/data-list'
import { EmptyState } from '@/components/common/empty-state'
import { RecordHubTabs } from '@/components/common/hub-tabs'
import { LinkSegments } from '@/components/common/link-segments'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { GameSessionBlock } from '@/components/games/game-session'
import { GamesExample } from '@/components/games/games-example'
import { formatTally } from '@/lib/design/outcome'
import { todayIsoKst } from '@/lib/format'
import { groupEditsBySession } from '@/lib/games/history'
import {
    filterSessions, GAME_RESULT_FILTERS, GAME_ROLE_FILTERS, GAME_TYPE_FILTERS, GAMES_PAGE, groupGamesIntoSessions, groupSessionsByMonth,
    parseGameFilter, parseShown, takeSessions, type GameFilter,
} from '@/lib/games/list'
import { NAV_LABEL, RECORD_PATH } from '@/lib/nav-items'
import { fetchGameEdits, fetchUserGames } from '@/lib/queries/games'
import { fetchMatchesByIds, fetchMatchHeadcounts } from '@/lib/queries/matches'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: NAV_LABEL.games }

type Props = { searchParams: Promise<{ type?: string; result?: string; role?: string; n?: string }> }

/** 필터 주소 — 기본값('전체')은 주소에 싣지 않는다. `shown`(그릴 묶음 수)은 「더 보기」만 싣는다 — 필터를 바꾸면 처음부터 */
function hrefOf(filter: GameFilter, shown?: number): string {
    const q = new URLSearchParams()
    if (filter.type !== 'all') q.set('type', filter.type)
    if (filter.result !== 'all') q.set('result', filter.result)
    if (filter.role !== 'all') q.set('role', filter.role)
    if (shown) q.set('n', String(shown))
    const s = q.toString()
    return s ? `/games?${s}` : '/games'
}

/**
 * 경기 결과 — 내가 뛴 게임 전부(매칭 안에서 기록한 것도, 매칭 없이 기록한 것도 한 목록). **한 게임 = 스코어 하나 = 한 줄**이고,
 * 같은 자리에서 친 게임은 **묶음**으로 모인다(매칭 = 같은 매칭, 직접 기록 = 같은 날짜·시각·코트·종목) — 묶음 머리가
 * 일시·경기장·종목·구분을 한 번만 말하고 그 아래 게임 줄, 맨 아래 「수정 기록」 아코디언.
 * **머리를 누르면 묶음이 접히고 펴진다**(12-15 — 묶음마다 게임 줄이 이어져 목록이 길었다). 맨 위(가장 최근) 묶음만 펼친 채로 시작하고,
 * 과거 묶음은 접힌 머리 한 줄이다 — 연 것은 화면 안 상태다(주소 그대로, 새로 고치면 다시 첫 묶음만 펴진다).
 * 거르기: **구분은 밑줄 탭**(화면을 가르는 축 — 그 경기가 내게 어떤 자리였나), 종목·승패는 탭 줄 오른쪽 세그먼트 토글.
 * **묶음 하나가 카드 한 장**이고 월은 카드 밖의 이름표다(그 달 전체의 내 전적). 처음엔 최근 묶음 10개만 그리고
 * 맨 아래 [이전 경기 더 보기]가 `?n=`을 10씩 늘린다 — 주소가 상태라 새로 고쳐도 같은 화면이다.
 */
export default async function GamesPage({ searchParams }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const params = await searchParams
    const filter = parseGameFilter(params)
    const shown = parseShown(params.n)
    const all = await fetchUserGames(user.id, user.id)
    const matchIds = [...new Set(all.flatMap((g) => (g.matchId ? [g.matchId] : [])))]
    const [matches, edits, headcounts] = await Promise.all([fetchMatchesByIds(matchIds), fetchGameEdits(user.id, matchIds), fetchMatchHeadcounts(matchIds)])
    const hosted = new Set([...matches.values()].filter((m) => m.hostId === user.id).map((m) => m.id))
    const sessions = filterSessions(groupGamesIntoSessions(all, matches, hosted, headcounts), user.id, filter)
    const editsOf = groupEditsBySession(edits)
    const { groups, restGames } = takeSessions(groupSessionsByMonth(sessions, user.id), shown)
    // 맨 위(가장 최근) 묶음만 펼쳐 둔다 — 과거 묶음이 쌓여 스크롤이 길어지는 것을 막는다(12-15). 나머지는 눌러서 편다.
    // 접힘은 클라이언트 상태(`GameSessionFold`)라 거르기·삭제로 **맨 위가 바뀌어도 옛 상태가 남는다** — 그래서 맨 위 묶음은 key를
    // 달리해 다시 세운다(새 맨 위는 펼쳐지고, 맨 위에서 내려간 묶음은 접힌다). 「더 보기」는 맨 위가 그대로라 펼친 것이 유지된다
    const newestKey = groups[0]?.sessions[0]?.key
    const record = <ActionButton href={RECORD_PATH} variant="solid" size="md">+ {NAV_LABEL.record}</ActionButton>

    return (
        <PageContainer>
            <PageHeader
                title={NAV_LABEL.games}
                tabs={<RecordHubTabs active="games" userId={user.id} />}
                description="기록한 경기는 바로 전적에 반영됩니다. 틀린 스코어는 참가자 누구나 고칠 수 있고, 고친 내용은 수정 기록에 남습니다"
                actions={record}
            />
            {all.length === 0 ? (
                // 예시 패널이 빈 상태를 겸한다 — 버튼은 헤더의 [+ 게임 기록하기] 하나
                <GamesExample today={todayIsoKst()} />
            ) : (
                <>
                    <LinkTabs
                        ariaLabel="구분"
                        activeKey={filter.role}
                        items={GAME_ROLE_FILTERS.map((f) => ({ ...f, href: hrefOf({ ...filter, role: f.key }) }))}
                        trailing={
                            <>
                                <LinkSegments
                                    ariaLabel="종목"
                                    activeKey={filter.type}
                                    items={GAME_TYPE_FILTERS.map((f) => ({ ...f, href: hrefOf({ ...filter, type: f.key }) }))}
                                />
                                <LinkSegments
                                    ariaLabel="승패"
                                    activeKey={filter.result}
                                    items={GAME_RESULT_FILTERS.map((f) => ({ ...f, href: hrefOf({ ...filter, result: f.key }) }))}
                                />
                            </>
                        }
                    />
                    {sessions.length === 0 ? (
                        <EmptyState title="조건에 맞는 경기가 없습니다" description="필터를 바꿔 보세요" />
                    ) : (
                        <>
                            <DataList grouped>
                                {groups.map((group) => (
                                    <Fragment key={group.key}>
                                        <DataListGroupLabel count={formatTally(group.tally)}>{group.label}</DataListGroupLabel>
                                        {group.sessions.map((s) => (
                                            <GameSessionBlock key={s.key === newestKey ? `${s.key}:top` : s.key} session={s} viewerId={user.id} edits={editsOf.get(s.key)} defaultOpen={s.key === newestKey} share={filter.result === 'all'} />
                                        ))}
                                    </Fragment>
                                ))}
                            </DataList>
                            {restGames > 0 && (
                                <div className="flex justify-center">
                                    <ActionButton href={hrefOf(filter, shown + GAMES_PAGE)} scroll={false} variant="outline" size="lg">
                                        이전 경기 더 보기 · 남은 {restGames}게임
                                    </ActionButton>
                                </div>
                            )}
                        </>
                    )}
                </>
            )}
        </PageContainer>
    )
}
