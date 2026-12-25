import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { EmptyState } from '@/components/common/empty-state'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { FriendGroupCreateForm } from '@/components/friends/friend-group-create-form'
import { FriendGroupList } from '@/components/friends/friend-group-list'
import { getViewer } from '@/lib/auth/viewer'
import { FRIENDS_PATH } from '@/lib/friends/friend'
import { fetchFriendGroups } from '@/lib/queries/friends'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: '친구 그룹' }

const PAGE_WIDTH = 'mx-auto w-full max-w-3xl'

/**
 * 친구 그룹 관리(0158, 메뉴 없음 · 본인만) — 친구 화면의 [그룹 관리]로 들어온다. 그룹을 만들고, 이름을 바꾸고, 순서를 옮기고, 지운다.
 * 그룹에 친구를 넣는 곳은 친구 목록의 줄(「⋯」 → 그룹 지정)이다 — 여기서는 묶음만 다룬다.
 * 그룹은 **나만 본다**: 친구에게 보이지 않고 알리지 않는다. 지워도 친구 관계는 그대로다.
 */
export default async function FriendGroupsPage() {
    const user = await getViewer()
    if (!user) redirect('/login')
    const groups = await fetchFriendGroups()

    return (
        <PageContainer>
            <PageHeader
                className={PAGE_WIDTH} title="친구 그룹"
                description="친구를 묶어 두면 매칭에 한 번에 초대합니다. 그룹은 나만 보고, 친구에게 알리지 않습니다"
                actions={<ActionButton href={FRIENDS_PATH} size="md">친구 목록</ActionButton>}
            />
            <div className={cn(PAGE_WIDTH, 'space-y-4')}>
                <FriendGroupCreateForm names={groups.map((g) => g.name)} />
                {groups.length === 0
                    ? <EmptyState title="아직 그룹이 없습니다" description="「화요 모임」처럼 이름을 붙여 만들고, 친구 목록에서 친구를 넣어 보세요." />
                    : <FriendGroupList groups={groups} />}
            </div>
        </PageContainer>
    )
}
