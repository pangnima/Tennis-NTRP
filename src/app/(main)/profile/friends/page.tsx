import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { EmptyState } from '@/components/common/empty-state'
import { GroupTabs } from '@/components/common/hub-tabs'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { FriendFinder } from '@/components/friends/friend-finder'
import { FriendGroupFilter } from '@/components/friends/friend-group-filter'
import { FriendInviteDialog } from '@/components/friends/friend-invite-dialog'
import { FriendRow } from '@/components/friends/friend-row'
import { FriendSuggestions } from '@/components/friends/friend-suggestions'
import { getViewer } from '@/lib/auth/viewer'
import { CARD_BASE } from '@/lib/design/tokens'
import { FRIEND_EMPTY, FRIEND_GROUP_EMPTY, FRIEND_TABS, friendTabHref, parseFriendTab, type FriendState, type FriendTab } from '@/lib/friends/friend'
import { parseFriendGroup } from '@/lib/friends/groups'
import { fetchFriendGroups, fetchFriendInviteToken, fetchFriendRequests, fetchFriends, fetchFriendSuggestions } from '@/lib/queries/friends'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: '친구' }

const ROW_STATE: Record<FriendTab, FriendState> = { friends: 'friends', received: 'received', sent: 'sent' }

/**
 * 친구(0144, 오너 결정 12-24) — 요청 → 수락하면 서로 친구. 탭 셋: 친구 · 받은 요청 · 보낸 요청.
 * **모임 허브의 화면**(12-25) — 제목 자리의 탭(`GroupTabs`)으로 클럽 · 커뮤니티와 오간다. 입구는 메뉴의 「모임」 · 내 허브의 「친구 초대」 ·
 * 내 정보의 「친구」 카드 · 친구 요청 알림. 친구에게만 열리는 정보는 없다. 폭은 허브의 다른 화면과 같다(탭이 화면마다 옮겨 다니지 않게).
 * **친구 탭 맨 위에 「친구 찾기」**(0157) — 닉네임 · 이름 검색 + 「함께 친 회원」. 친구가 0명이어도 바로 누를 것이 있다.
 * **머리의 [초대 링크]**(0158) — 링크를 연 회원이 누르면 바로 친구. **친구 탭의 그룹 칩**(`?group=`) — 내 그룹으로 목록을 거르고,
 * 친구 줄의 「⋯」에서 그룹을 정한다. 그룹 만들기 · 이름 · 순서 · 삭제는 [그룹 관리] 화면.
 */
export default async function FriendsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[]; group?: string | string[] }> }) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const params = await searchParams
    const tab = parseFriendTab(params.tab)
    const onFriends = tab === 'friends'
    const [friends, requests, suggestions, groups, inviteToken] = await Promise.all([
        fetchFriends(user.id), fetchFriendRequests(user.id), onFriends ? fetchFriendSuggestions() : Promise.resolve([]),
        onFriends ? fetchFriendGroups() : Promise.resolve([]), fetchFriendInviteToken(),
    ])
    const lists = { friends, received: requests.received, sent: requests.sent }
    const group = onFriends ? parseFriendGroup(params.group, groups) : null
    const rows = group ? friends.filter((f) => group.memberIds.includes(f.id)) : lists[tab]
    const empty = group ? FRIEND_GROUP_EMPTY : FRIEND_EMPTY[tab]

    return (
        <PageContainer>
            <PageHeader
                title="친구" tabs={<GroupTabs active="friends" />} description="자주 함께 치는 회원을 친구로 두면 매칭에 초대하기 쉽고, 통계로 바로 갑니다"
                actions={<FriendInviteDialog token={inviteToken} />}
            />
            <div className="space-y-4">
                <LinkTabs
                    ariaLabel="친구 목록 나누기" activeKey={tab}
                    items={FRIEND_TABS.map((t) => ({ key: t.key, label: lists[t.key].length > 0 ? `${t.label} ${lists[t.key].length}` : t.label, href: friendTabHref(t.key) }))}
                />
                {onFriends && <FriendFinder><FriendSuggestions members={suggestions} /></FriendFinder>}
                {onFriends && friends.length > 0 && <FriendGroupFilter groups={groups} activeId={group?.id ?? null} />}
                {rows.length === 0
                    ? <EmptyState title={empty.title} description={empty.description} />
                    : (
                        <ul className={cn(CARD_BASE, 'divide-y divide-border')}>
                            {rows.map((member) => <FriendRow key={member.id} member={member} state={ROW_STATE[tab]} groups={onFriends ? groups : undefined} />)}
                        </ul>
                    )}
            </div>
        </PageContainer>
    )
}
