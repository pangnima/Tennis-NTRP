import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { EmptyState } from '@/components/common/empty-state'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { RacketCard } from '@/components/rackets/racket-card'
import { RacketLogList } from '@/components/rackets/racket-log-list'
import { getViewer } from '@/lib/auth/viewer'
import { todayIsoKst } from '@/lib/format'
import { fetchRacketViews } from '@/lib/queries/rackets'
import { RACKETS_MAX } from '@/lib/rackets/racket'

export const metadata: Metadata = { title: '내 라켓 · 스트링' }

const PAGE_WIDTH = 'mx-auto w-full max-w-3xl'
const NEW_PATH = '/profile/rackets/new'

/**
 * 내 라켓 · 스트링(0143) — 라켓마다 줄을 갈 때를 본다: 줄을 갈고 지난 날 수와 그 뒤에 친 게임 수 가운데 더 찬 쪽.
 * 게임 수는 내 경기 기록에서 센다(주력 라켓에만 · 복식 1 · 단식 2). **본인만 보는 화면이다.**
 */
export default async function RacketsPage() {
    const user = await getViewer()
    if (!user) redirect('/login')

    const { views, logs } = await fetchRacketViews(user.id)
    const today = todayIsoKst()
    return (
        <PageContainer>
            <PageHeader
                className={PAGE_WIDTH} title="내 라켓 · 스트링"
                description="줄을 갈고 지난 날과 그 뒤에 친 게임 수로 교체할 때를 알려 줍니다. 나만 봅니다"
                actions={views.length > 0 && views.length < RACKETS_MAX && <ActionButton href={NEW_PATH} size="md" variant="solid">라켓 추가</ActionButton>}
            />
            <div className={`${PAGE_WIDTH} space-y-8`}>
                {views.length === 0 ? (
                    <EmptyState
                        size="md" title="적어 둔 라켓이 없습니다"
                        description="라켓과 줄을 간 날을 적어 두면, 경기 기록에서 게임 수를 세어 교체할 때를 알려 줍니다"
                        actions={<ActionButton href={NEW_PATH} size="md" variant="solid">라켓 추가</ActionButton>}
                    />
                ) : (
                    <ul className="space-y-3">
                        {views.map((view) => <RacketCard key={view.racket.id} view={view} today={today} />)}
                    </ul>
                )}
                <RacketLogList logs={logs.slice(0, 10)} />
            </div>
        </PageContainer>
    )
}
