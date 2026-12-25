import { FORM_PAGE_WIDE } from '@/lib/design/tokens'
import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { BracketImportForm } from '@/components/matches/bracket-import/bracket-import-form'
import { MatchForm } from '@/components/matches/match-form'
import type { MatchFormValues } from '@/components/matches/use-match-form'
import { defaultCapacity, formatAmountInput } from '@/lib/matches/fee'
import { DEFAULT_DURATION_MINUTES, nextMatchStart } from '@/lib/matches/when'
import { BRACKET_IMPORT_FROM } from '@/lib/bracket/handoff'
import { clubHref, isClubMember, isClubOfficer } from '@/lib/clubs/club'
import { nextOccurrence } from '@/lib/clubs/recurring'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { fetchClub, fetchClubRecurring, fetchClubStanding } from '@/lib/queries/clubs'
import { fetchFriendGroupPicks } from '@/lib/queries/friends'
import { fetchGameDefaults } from '@/lib/queries/games'
import { fetchViewerProfile } from '@/lib/queries/users'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: '매칭 만들기' }

/**
 * `?from=bracket` — 대진표 작성기(`/bracket`)의 [이 대진표로 매칭 만들기]로 온 길이다(12-24). 명단 · 대진은 주소가 아니라 그 기기의 저장소에 있어
 * 브라우저 쪽 `BracketImportForm`이 읽는다(서버는 무엇을 가져오는지 모른다 — 매칭을 만들 때에만 받는다).
 * `?club=<id>` — 클럽 화면의 [클럽 매칭 만들기]로 온 길이다(0152). 내가 그 클럽의 회원일 때만 클럽 매칭 폼이 선다(공개 범위 「클럽 회원만 │ 전체 공개」) —
 * 아니면 클럽 화면으로 돌려보낸다. 스위치가 꺼진 배포는 이 꼬리를 없는 것으로 본다.
 * `?club=<id>&recurring=<틀 id>` — 클럽 화면의 [이번 주 매칭 만들기]로 온 길이다(0160). **값은 주소가 아니라 서버가 그 클럽의 정기 모임 틀에서 읽어** 폼을 채운다
 * (날짜 = 다가오는 그 요일). 클럽장 · 운영진에게만 채워 주고, 꼬리의 id가 지금 틀과 다르면(그 사이 지워졌거나 남의 것) 보통의 클럽 매칭 폼이다.
 */
export default async function NewMatchPage({ searchParams }: { searchParams: Promise<{ from?: string; club?: string; recurring?: string }> }) {
    const user = await getViewer()
    if (!user) redirect('/login')
    const { from, club: clubParam, recurring: recurringParam } = await searchParams
    const importing = from === BRACKET_IMPORT_FROM
    const clubId = CLUBS_OPEN && !importing && clubParam ? clubParam : null

    // 폼의 기본값만 필요하다 — 전적 전체가 아니라 최근 코트·표면 한 번(12-17 4단계). 가져오기는 「명단에서 나」를 제안할 내 이름도(레이아웃이 이미 읽은 것)
    // 회원 초대 칸의 「친구 그룹」 칩(0158) — 가져오기에는 그 칸이 없다
    const [defaults, profile, club, standing, friendGroups, template] = await Promise.all([
        fetchGameDefaults(user.id), importing ? fetchViewerProfile(user.id) : null,
        clubId ? fetchClub(clubId) : null, clubId ? fetchClubStanding(clubId, user.id) : null,
        importing ? [] : fetchFriendGroupPicks(user.id),
        clubId && recurringParam ? fetchClubRecurring(clubId) : null,
    ])
    if (clubId && !(club && standing && isClubMember(standing))) redirect(clubHref(clubId))
    const recurring = template && template.id === recurringParam && standing && isClubOfficer(standing) ? template : null
    // 기본 일시는 다음 정각 — 직접 기록의 기본값(오늘 현재 시)을 쓰면 만들자마자 이미 시작한 매칭이 된다
    const start = nextMatchStart()
    const initial: MatchFormValues = {
        title: '', matchType: 'men_doubles', playedAt: start.playedAt, playedTime: start.playedTime, duration: String(DEFAULT_DURATION_MINUTES),
        surface: defaults.surface, courtName: defaults.courtName, courtNo: '', courtFee: '', capacity: String(defaultCapacity('men_doubles')), notes: '', access: club ? 'club' : 'public', password: '', invitees: [],
        clubId: club?.id,
        // 정기 모임의 값(0160) — 다가오는 그 요일 · 적어 둔 시각 · 코트 · 인원 · 제목. 만들기 전에 폼에서 고칠 수 있다
        ...(recurring && {
            title: recurring.title, matchType: recurring.matchType, playedAt: nextOccurrence(recurring.weekday, recurring.startTime), playedTime: recurring.startTime,
            duration: String(recurring.durationMinutes), surface: recurring.surface, courtName: recurring.courtName, courtNo: recurring.courtNo ?? '',
            courtFee: recurring.courtFee != null ? formatAmountInput(String(recurring.courtFee)) : '', capacity: String(recurring.capacity), notes: recurring.notes ?? '',
        }),
    }
    return (
        <PageContainer>
            <PageHeader
                className={FORM_PAGE_WIDE}
                title={club ? '클럽 매칭 만들기' : '매칭 만들기'}
                description={recurring
                    ? `${club?.name ?? ''}의 정기 모임 값으로 채웠습니다. 날짜와 내용을 확인하고 만드세요. 만들면 클럽 회원에게 알림이 갑니다`
                    : club
                    ? `${club.name}의 매칭입니다. 만들면 클럽 회원에게 알림이 갑니다. 스코어는 매칭 안에서 게임마다 기록합니다`
                    : '일정과 장소를 정하고 사람을 부릅니다. 스코어는 매칭 안에서 게임마다 기록합니다'}
            />
            <div className={FORM_PAGE_WIDE}>
                {importing
                    ? <BracketImportForm viewerId={user.id} me={{ name: profile?.name ?? null, nickname: profile?.nickname ?? null }} initial={initial} recentCourtNames={defaults.recentCourtNames} />
                    : <MatchForm viewerId={user.id} initial={initial} recentCourtNames={defaults.recentCourtNames} club={club ? {} : undefined} friendGroups={friendGroups} />}
            </div>
        </PageContainer>
    )
}
