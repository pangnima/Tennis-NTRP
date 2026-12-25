import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { PageHeader } from '@/components/common/page-header'
import { ClubTitle } from '@/components/clubs/club-avatar'
import { ClubInviteJoin } from '@/components/clubs/club-invite-join'
import { getViewer } from '@/lib/auth/viewer'
import { CLUBS_PATH, clubHref, clubJoinPath, clubListHref, clubMemberCountLabel } from '@/lib/clubs/club'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { clubRegionLabel } from '@/lib/clubs/regions'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { needsProfileOnboarding, PROFILE_ONBOARDING_PATH } from '@/lib/profile/onboarding-gate'
import { fetchInvitedClub } from '@/lib/queries/clubs'
import { fetchViewerProfile } from '@/lib/queries/users'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: '클럽 초대', robots: { index: false, follow: false } }

const CARD_WIDTH = 'mx-auto w-full max-w-xl space-y-5'

type Props = { params: Promise<{ token: string }> }

/**
 * 클럽 초대 링크(0151) — **비로그인도 열린다**. 보이는 것은 로고(0159) · 이름 · 지역 · 회원 수 · 소개뿐이다(회원 이름은 없다).
 *   · 로그인한 회원: [가입하기] — 신청 · 승인 없이 바로 클럽 회원이 된다. 이미 클럽 회원이면 그 클럽으로 보낸다
 *   · 비로그인: [로그인하고 가입] · [회원가입] — 마치면 이 주소로 돌아온다(`next`)
 *   · 프로필을 아직 완성하지 않은 소셜 가입자: 완성 화면으로(`next`를 싣고) — 완성 뒤 여기로 돌아온다
 * 없는 · 꺼진 · 다시 만들어진 링크와 닫힌 · 숨긴 클럽은 가르지 않고 「초대 링크를 열 수 없습니다」.
 */
export default async function ClubJoinPage({ params }: Props) {
    if (!CLUBS_OPEN) notFound()
    const { token } = await params
    const [user, club] = await Promise.all([getViewer(), fetchInvitedClub(token)])
    const back = clubJoinPath(token)

    if (!club) {
        return (
            <div className={CARD_WIDTH}>
                <PageHeader title="초대 링크를 열 수 없습니다" description="링크가 꺼졌거나 다시 만들어졌습니다. 링크를 건넨 분에게 새 링크를 부탁해 주세요" />
                <div className="flex flex-wrap gap-2">
                    {user && <ActionButton href={clubListHref('find')} size="lg" variant="solid">클럽 찾기</ActionButton>}
                    <ActionButton href={user ? CLUBS_PATH : '/'} size="lg">{user ? '내 클럽' : '처음으로'}</ActionButton>
                </div>
            </div>
        )
    }

    if (user) {
        if (club.joined && club.id) redirect(clubHref(club.id))
        if (needsProfileOnboarding(await fetchViewerProfile(user.id))) redirect(`${PROFILE_ONBOARDING_PATH}?next=${encodeURIComponent(back)}`)
    }
    const next = encodeURIComponent(back)

    return (
        <div className={CARD_WIDTH}>
            <PageHeader
                eyebrow="클럽 초대" title={<ClubTitle clubId={club.id} name={club.name} logoUrl={club.logoUrl} />} info={`${clubRegionLabel(club.region)} · ${clubMemberCountLabel(club.memberCount)}`}
                note={club.intro && <p className={cn(TYPO.body2, 'whitespace-pre-line break-keep wrap-anywhere')}>{club.intro}</p>}
            />
            <section aria-label="클럽 가입" className={cn(CARD_BASE, 'space-y-4 p-5')}>
                {club.full ? (
                    <p className={cn(TYPO.body2, 'break-keep')}>정원이 찼습니다. 자리가 나면 같은 링크로 들어올 수 있습니다.</p>
                ) : user ? (
                    <>
                        <p className={cn(TYPO.body2, 'break-keep')}>초대받은 클럽입니다. 가입하면 바로 클럽 회원이 됩니다.</p>
                        <ClubInviteJoin token={token} />
                    </>
                ) : (
                    <>
                        <p className={cn(TYPO.body2, 'break-keep')}>로그인하면 이 클럽에 바로 가입할 수 있습니다. 계정이 없으면 가입한 뒤 이 화면으로 돌아옵니다.</p>
                        <div className="flex flex-wrap gap-2">
                            <ActionButton href={`/login?next=${next}`} size="lg" variant="solid">로그인하고 가입</ActionButton>
                            <ActionButton href={`/signup?next=${next}`} size="lg">회원가입</ActionButton>
                        </div>
                    </>
                )}
            </section>
        </div>
    )
}
