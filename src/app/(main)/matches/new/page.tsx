import { FORM_PAGE_WIDE } from '@/lib/design/tokens'
import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { BracketImportForm } from '@/components/matches/bracket-import/bracket-import-form'
import { MatchForm } from '@/components/matches/match-form'
import type { MatchFormValues } from '@/components/matches/use-match-form'
import { defaultCapacity } from '@/lib/matches/fee'
import { DEFAULT_DURATION_MINUTES, nextMatchStart } from '@/lib/matches/when'
import { BRACKET_IMPORT_FROM } from '@/lib/bracket/handoff'
import { fetchGameDefaults } from '@/lib/queries/games'
import { fetchViewerProfile } from '@/lib/queries/users'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: '매칭 만들기' }

/**
 * `?from=bracket` — 대진표 작성기(`/bracket`)의 [이 대진표로 매칭 만들기]로 온 길이다(12-24). 명단 · 대진은 주소가 아니라 그 기기의 저장소에 있어
 * 브라우저 쪽 `BracketImportForm`이 읽는다(서버는 무엇을 가져오는지 모른다 — 매칭을 만들 때에만 받는다).
 */
export default async function NewMatchPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
    const user = await getViewer()
    if (!user) redirect('/login')
    const importing = (await searchParams).from === BRACKET_IMPORT_FROM

    // 폼의 기본값만 필요하다 — 전적 전체가 아니라 최근 코트·표면 한 번(12-17 4단계). 가져오기는 「명단에서 나」를 제안할 내 이름도(레이아웃이 이미 읽은 것)
    const [defaults, profile] = await Promise.all([fetchGameDefaults(user.id), importing ? fetchViewerProfile(user.id) : null])
    // 기본 일시는 다음 정각 — 직접 기록의 기본값(오늘 현재 시)을 쓰면 만들자마자 이미 시작한 매칭이 된다
    const start = nextMatchStart()
    const initial: MatchFormValues = {
        title: '', matchType: 'men_doubles', playedAt: start.playedAt, playedTime: start.playedTime, duration: String(DEFAULT_DURATION_MINUTES),
        surface: defaults.surface, courtName: defaults.courtName, courtNo: '', courtFee: '', capacity: String(defaultCapacity('men_doubles')), notes: '', access: 'public', password: '', invitees: [],
    }
    return (
        <PageContainer>
            <PageHeader
                className={FORM_PAGE_WIDE}
                title="매칭 만들기"
                description="일정과 장소를 정하고 사람을 부릅니다. 스코어는 매칭 안에서 게임마다 기록합니다"
            />
            <div className={FORM_PAGE_WIDE}>
                {importing
                    ? <BracketImportForm viewerId={user.id} me={{ name: profile?.name ?? null, nickname: profile?.nickname ?? null }} initial={initial} recentCourtNames={defaults.recentCourtNames} />
                    : <MatchForm viewerId={user.id} initial={initial} recentCourtNames={defaults.recentCourtNames} />}
            </div>
        </PageContainer>
    )
}
