import { redirect } from 'next/navigation'

import { EmptyState } from '@/components/common/empty-state'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { SessionEnded } from '@/components/common/session-ended'
import { ThreadRow } from '@/components/messages/thread-row'
import { LIST_CARD } from '@/lib/design/tokens'
import { MESSAGES_PATH, NAV_LABEL } from '@/lib/nav-items'
import { fetchMessageThreads } from '@/lib/queries/messages'
import { getVerifiedViewer, getViewer } from '@/lib/auth/viewer'

export const metadata = { title: NAV_LABEL.messages }

const WIDTH = 'mx-auto w-full max-w-3xl'

/** 쪽지함 — 상대별 한 줄, 최근 대화부터. 새 쪽지는 프로필·글·매칭의 [쪽지]에서 시작한다(여기에는 「새 쪽지」 버튼이 없다) */
export default async function MessagesPage() {
    const user = await getViewer()
    if (!user) redirect('/login')
    // 쪽지는 Auth 서버에 한 번 더 묻는다 — 끊긴 기기가 토큰 만료까지 읽지 못하게(`getVerifiedViewer`)
    if (!(await getVerifiedViewer())) return <SessionEnded next={MESSAGES_PATH} />

    const threads = await fetchMessageThreads()
    return (
        <PageContainer>
            <PageHeader className={WIDTH} title={NAV_LABEL.messages} description="회원과 주고받은 쪽지예요. 실시간이 아니라 새 쪽지는 알림으로 알려 드려요" />
            <div className={WIDTH}>
                {threads.length === 0
                    ? <EmptyState size="md" title="주고받은 쪽지가 없어요" description="회원의 프로필이나 커뮤니티 글에서 [쪽지]를 눌러 보내 보세요" />
                    : <ul className={LIST_CARD}>{threads.map((t) => <ThreadRow key={t.peer.id} thread={t} />)}</ul>}
            </div>
        </PageContainer>
    )
}
