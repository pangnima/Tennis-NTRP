import { FORM_PAGE_WIDE } from '@/lib/design/tokens'
import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { MatchForm } from '@/components/matches/match-form'
import type { MatchFormValues } from '@/components/matches/use-match-form'
import { formatAmountInput } from '@/lib/matches/fee'
import { fetchGameDefaults } from '@/lib/queries/games'
import { fetchMatchById, fetchMatchGames } from '@/lib/queries/matches'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: '매칭 수정' }

type Props = { params: Promise<{ id: string }> }

/**
 * 매칭 정보 수정 — 호스트만, 확정 전에만(아니면 매칭 화면으로). 만들기와 같은 폼을 지금 값으로 연다.
 * 게임이 있으면 종목을 잠근다(보드의 자리 수가 종목을 따른다 — DB `match_type_locked`). 비밀번호는 바꿀 때만 적는다.
 * 일시·표면·코트를 바꾸면 매칭 안 게임의 값도 따라간다(DB `update_match`). 「클럽 회원만」 매칭(0152)은 공개 범위가 잠겨 있다.
 */
export default async function EditMatchPage({ params }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const { id } = await params
    const match = await fetchMatchById(id)
    if (!match) redirect('/matches')
    if (match.hostId !== user.id || match.confirmedAt) redirect(`/matches/${id}`)

    // 폼의 코트 후보만 필요하다 — 전적 전체가 아니라 최근 코트명(12-17 4단계)
    const [games, defaults] = await Promise.all([fetchMatchGames(id, false, user.id), fetchGameDefaults(user.id)])
    const initial: MatchFormValues = {
        title: match.title ?? '', matchType: match.matchType, playedAt: match.playedAt, playedTime: match.playedTime ?? '',
        duration: String(match.durationMinutes), surface: match.surface ?? '', courtName: match.courtName ?? '', courtNo: match.courtNo ?? '',
        courtFee: match.courtFee == null ? '' : formatAmountInput(String(match.courtFee)), capacity: String(match.capacity), notes: match.notes ?? '',
        // 「클럽 회원만」(0152)은 만든 뒤 바꾸지 않는다 — 칸은 잠긴 채 보인다. 꼬리표만 단 공개 매칭은 보통 매칭처럼 고친다
        access: match.clubOnly ? 'club' : match.isListed ? 'public' : 'private', password: '', invitees: [],
    }

    return (
        <PageContainer>
            <PageHeader
                className={FORM_PAGE_WIDE}
                title="매칭 수정"
                description="방 제목·일정·장소·공개 범위를 고칩니다. 참가자 초대는 매칭 화면에서 합니다"
            />
            <div className={FORM_PAGE_WIDE}>
                <MatchForm
                    viewerId={user.id} initial={initial} recentCourtNames={defaults.recentCourtNames}
                    edit={{ matchId: id, typeLocked: games.length > 0, wasPrivate: !match.isListed }}
                    club={match.clubOnly ? { fixed: true } : undefined}
                />
            </div>
        </PageContainer>
    )
}
