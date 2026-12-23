import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { RacketForm } from '@/components/rackets/racket-form'
import { getViewer } from '@/lib/auth/viewer'
import { todayIsoKst } from '@/lib/format'
import { fetchRacket } from '@/lib/queries/rackets'
import { toRacketForm } from '@/lib/rackets/racket'

export const metadata: Metadata = { title: '라켓 수정' }

const FORM_WIDTH = 'mx-auto w-full max-w-2xl'

type Props = { params: Promise<{ id: string }> }

/** 라켓 수정 — 내 라켓만(남의 것 · 없는 것은 RLS가 주지 않는다 → 목록으로) */
export default async function EditRacketPage({ params }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const { id } = await params
    const racket = await fetchRacket(id)
    if (!racket) redirect('/profile/rackets')

    return (
        <PageContainer>
            <PageHeader className={FORM_WIDTH} title="라켓 수정" />
            <div className={FORM_WIDTH}>
                <RacketForm initial={toRacketForm(racket)} today={todayIsoKst()} racketId={racket.id} />
            </div>
        </PageContainer>
    )
}
