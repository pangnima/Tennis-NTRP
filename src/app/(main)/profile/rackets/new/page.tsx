import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { RacketForm } from '@/components/rackets/racket-form'
import { getViewer } from '@/lib/auth/viewer'
import { todayIsoKst } from '@/lib/format'
import { emptyRacketForm } from '@/lib/rackets/racket'

export const metadata: Metadata = { title: '라켓 추가' }

const FORM_WIDTH = 'mx-auto w-full max-w-2xl'

/** 라켓 추가 — 전체 화면 한 장. 첫 라켓은 저절로 주력이 된다 */
export default async function NewRacketPage() {
    const user = await getViewer()
    if (!user) redirect('/login')

    const today = todayIsoKst()
    return (
        <PageContainer>
            <PageHeader className={FORM_WIDTH} title="라켓 추가" description="처음 적는 라켓이 주력이 됩니다. 경기 기록의 게임 수는 주력 라켓에 더해집니다" />
            <div className={FORM_WIDTH}>
                <RacketForm initial={emptyRacketForm(today)} today={today} />
            </div>
        </PageContainer>
    )
}
