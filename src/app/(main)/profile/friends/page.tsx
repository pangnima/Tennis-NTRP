import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { EmptyState } from '@/components/common/empty-state'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { FriendRow } from '@/components/friends/friend-row'
import { getViewer } from '@/lib/auth/viewer'
import { CARD_BASE } from '@/lib/design/tokens'
import { FRIEND_EMPTY, FRIEND_TABS, friendTabHref, parseFriendTab, type FriendState, type FriendTab } from '@/lib/friends/friend'
import { fetchFriendRequests, fetchFriends } from '@/lib/queries/friends'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: '친구' }

const PAGE_WIDTH = 'mx-auto w-full max-w-3xl'
const ROW_STATE: Record<FriendTab, FriendState> = { friends: 'friends', received: 'received', sent: 'sent' }

/**
 * 친구(0144, 오너 결정 12-24) — 요청 → 수락하면 서로 친구. 탭 셋: 친구 · 받은 요청 · 보낸 요청.
 * 메뉴는 없다 — 내 정보의 「친구」 카드와 친구 요청 알림으로 들어온다. 친구에게만 열리는 정보는 없다.
 */
export default async function FriendsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const tab = parseFriendTab((await searchParams).tab)
    const [friends, requests] = await Promise.all([fetchFriends(user.id), fetchFriendRequests(user.id)])
    const lists = { friends, received: requests.received, sent: requests.sent }
    const rows = lists[tab]
    const empty = FRIEND_EMPTY[tab]

    return (
        <PageContainer>
            <PageHeader className={PAGE_WIDTH} title="친구" description="자주 함께 치는 회원을 친구로 두면 매칭에 초대하기 쉽고, 통계로 바로 갑니다" />
            <div className={cn(PAGE_WIDTH, 'space-y-4')}>
                <LinkTabs
                    ariaLabel="친구 목록 나누기" activeKey={tab}
                    items={FRIEND_TABS.map((t) => ({ key: t.key, label: lists[t.key].length > 0 ? `${t.label} ${lists[t.key].length}` : t.label, href: friendTabHref(t.key) }))}
                />
                {rows.length === 0
                    ? <EmptyState title={empty.title} description={empty.description} />
                    : (
                        <ul className={cn(CARD_BASE, 'divide-y divide-border')}>
                            {rows.map((member) => <FriendRow key={member.id} member={member} state={ROW_STATE[tab]} />)}
                        </ul>
                    )}
            </div>
        </PageContainer>
    )
}
