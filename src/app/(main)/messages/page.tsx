import { redirect } from 'next/navigation'

import { EmptyState } from '@/components/common/empty-state'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { ThreadRow } from '@/components/messages/thread-row'
import { LIST_CARD } from '@/lib/design/tokens'
import { NAV_LABEL } from '@/lib/nav-items'
import { fetchMessageThreads } from '@/lib/queries/messages'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: NAV_LABEL.messages }

const WIDTH = 'mx-auto w-full max-w-3xl'

/** 쪽지함 — 상대별 한 줄, 최근 대화부터. 새 쪽지는 프로필·글·매칭의 [쪽지]에서 시작한다(여기에는 「새 쪽지」 버튼이 없다) */
export default async function MessagesPage() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    const threads = await fetchMessageThreads()
    return (
        <PageContainer>
            <PageHeader className={WIDTH} title={NAV_LABEL.messages} description="회원과 주고받은 쪽지입니다. 실시간이 아니라 새 쪽지는 알림으로 알려 드립니다" />
            <div className={WIDTH}>
                {threads.length === 0
                    ? <EmptyState size="md" title="주고받은 쪽지가 없습니다" description="회원의 프로필이나 커뮤니티 글에서 [쪽지]를 눌러 보내 보세요" />
                    : <ul className={LIST_CARD}>{threads.map((t) => <ThreadRow key={t.peer.id} thread={t} />)}</ul>}
            </div>
        </PageContainer>
    )
}
