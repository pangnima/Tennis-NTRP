import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { ClubRecurringForm, type ClubRecurringValues } from '@/components/clubs/club-recurring-form'
import { getViewer } from '@/lib/auth/viewer'
import { CLUBS_PATH, clubHref, isClubOfficer } from '@/lib/clubs/club'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { defaultCapacity, formatAmountInput } from '@/lib/matches/fee'
import { DEFAULT_DURATION_MINUTES } from '@/lib/matches/when'
import { fetchClub, fetchClubRecurring, fetchClubStanding } from '@/lib/queries/clubs'
import { fetchGameDefaults } from '@/lib/queries/games'

export const metadata: Metadata = { title: '정기 모임' }

const FORM_WIDTH = 'mx-auto w-full max-w-2xl'

type Props = { params: Promise<{ id: string }> }

/**
 * 클럽 정기 모임(0160) — **클럽장 · 운영진만**(아니면 클럽 화면으로). 클럽당 하나라 만들기와 고치기가 같은 화면이다:
 * 적어 둔 틀이 있으면 그 값으로, 없으면 내 최근 코트 · 표면을 기본값으로 연다.
 * 저장해도 매칭은 생기지 않는다 — 클럽 화면 매칭 탭의 [이번 주 매칭 만들기]가 이 값으로 매칭 만들기 폼을 채운다.
 */
export default async function ClubRecurringPage({ params }: Props) {
    if (!CLUBS_OPEN) notFound()
    const user = await getViewer()
    if (!user) redirect('/login')

    const { id } = await params
    const [club, standing] = await Promise.all([fetchClub(id), fetchClubStanding(id, user.id)])
    if (!club) redirect(CLUBS_PATH)
    if (!isClubOfficer(standing)) redirect(clubHref(id))

    const [recurring, defaults] = await Promise.all([fetchClubRecurring(id), fetchGameDefaults(user.id)])
    const initial: ClubRecurringValues = recurring
        ? {
            weekday: String(recurring.weekday), startTime: recurring.startTime, duration: String(recurring.durationMinutes), matchType: recurring.matchType,
            surface: recurring.surface, courtName: recurring.courtName, courtNo: recurring.courtNo ?? '', capacity: String(recurring.capacity),
            courtFee: recurring.courtFee != null ? formatAmountInput(String(recurring.courtFee)) : '', title: recurring.title, notes: recurring.notes ?? '',
        }
        : {
            weekday: '', startTime: '20:00', duration: String(DEFAULT_DURATION_MINUTES), matchType: 'men_doubles',
            surface: defaults.surface, courtName: defaults.courtName, courtNo: '', capacity: String(defaultCapacity('men_doubles')), courtFee: '', title: '', notes: '',
        }

    return (
        <PageContainer>
            <PageHeader
                className={FORM_WIDTH} title="정기 모임"
                description={`${club.name}의 정기 모임입니다. 매주 모이는 요일 · 시각 · 코트를 적어 두면 클럽 화면에서 그 값으로 매칭을 한 번에 엽니다. 매칭이 저절로 생기지는 않습니다`}
            />
            <div className={FORM_WIDTH}>
                <ClubRecurringForm clubId={club.id} initial={initial} recentCourtNames={defaults.recentCourtNames} exists={!!recurring} />
            </div>
        </PageContainer>
    )
}
