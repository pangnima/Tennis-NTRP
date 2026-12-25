import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { ClubForm } from '@/components/clubs/club-form'
import { ClubLogoField } from '@/components/clubs/club-logo-field'
import { getViewer } from '@/lib/auth/viewer'
import { CLUBS_PATH, clubHref } from '@/lib/clubs/club'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { parseClubRegion } from '@/lib/clubs/regions'
import { fetchClub, fetchClubStanding } from '@/lib/queries/clubs'

export const metadata: Metadata = { title: '클럽 수정' }

const FORM_WIDTH = 'mx-auto w-full max-w-2xl'
/** 로고 칸과 폼 — 같은 폭에 같은 간격으로 쌓는다(폼 안의 카드 사이와 같다) */
const FORM_STACK = `${FORM_WIDTH} space-y-5`

type Props = { params: Promise<{ id: string }> }

/**
 * 클럽 수정 — **클럽장만**(아니면 클럽 화면으로). 만들기와 같은 폼을 지금 값으로 연다. 비공개로 바꾸면 기다리던 가입 신청은 지워진다.
 * 맨 위의 「로고」 칸(0159)은 폼과 따로 저장된다 — 고르면 그 자리에서 바뀐다.
 */
export default async function EditClubPage({ params }: Props) {
    if (!CLUBS_OPEN) notFound()
    const user = await getViewer()
    if (!user) redirect('/login')

    const { id } = await params
    const [club, standing] = await Promise.all([fetchClub(id), fetchClubStanding(id, user.id)])
    if (!club) redirect(CLUBS_PATH)
    if (standing !== 'owner') redirect(clubHref(id))

    return (
        <PageContainer>
            <PageHeader className={FORM_WIDTH} title="클럽 수정" description="로고 · 이름 · 소개 · 지역 · 공개 범위를 고칩니다. 클럽장만 고칠 수 있습니다" />
            <div className={FORM_STACK}>
                <ClubLogoField clubId={club.id} name={club.name} logoUrl={club.logoUrl} />
                <ClubForm clubId={club.id} initial={{ name: club.name, intro: club.intro ?? '', region: parseClubRegion(club.region) ?? '', listed: club.listed }} />
            </div>
        </PageContainer>
    )
}
