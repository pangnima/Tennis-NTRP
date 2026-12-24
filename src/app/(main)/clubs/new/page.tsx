import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { ClubForm } from '@/components/clubs/club-form'
import { getViewer } from '@/lib/auth/viewer'
import { CLUBS_OPEN } from '@/lib/clubs/open'

export const metadata: Metadata = { title: '클럽 만들기' }

const FORM_WIDTH = 'mx-auto w-full max-w-2xl'

/** 클럽 만들기 — 전체 화면 한 장. 만든 사람이 클럽장이 되고, 만든 뒤 클럽 화면에서 초대 링크를 건넨다 */
export default async function NewClubPage() {
    if (!CLUBS_OPEN) notFound()
    const user = await getViewer()
    if (!user) redirect('/login')

    return (
        <PageContainer>
            <PageHeader className={FORM_WIDTH} title="클럽 만들기" description="만든 사람이 클럽장이 됩니다. 이름 · 소개 · 공개 범위는 나중에 고칠 수 있습니다" />
            <div className={FORM_WIDTH}>
                <ClubForm initial={{ name: '', intro: '', region: '', listed: true }} />
            </div>
        </PageContainer>
    )
}
