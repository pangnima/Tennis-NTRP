import 'server-only'

import { memberLabel } from '@/lib/profile/mask-name'
import { fetchUsersByIds } from '@/lib/queries/users'
import type { User } from '@/types'
import type { UnifiedHeadToHead } from '@/lib/analytics/head-to-head'

/**
 * 통계 주인(`ownerId`)과 상대·파트너로 userMap을 구성한다 — fetchAnalyticsBundle이 쓴다. 클라이언트 카드(상대 전적)로 가는 값이라
 * `name`은 **화면 이름**으로 바꿔 둔다(12-15 밤 — 남은 「닉네임(김*수)」, 보는 사람 본인은 「닉네임(홍길동)」). 주인도 넣는다 — 상대 전적의 「나」 자리.
 */
export async function buildUserMap(ownerId: string, viewerId: string, ids: string[]): Promise<Map<string, User>> {
    const userIds = new Set([ownerId, ...ids.filter(Boolean)])
    const allUsers = await fetchUsersByIds([...userIds])
    return new Map(allUsers.map((u) => [u.id, {
        ...u, name: memberLabel({ name: u.name, nickname: u.nickname, deleted: !!u.deletedAt }, { self: u.id === viewerId }),
    }]))
}

/** UnifiedHeadToHead[] 에서 상대 userId 목록 추출 (null 제외) */
export function extractUnifiedH2hIds(h2hList: UnifiedHeadToHead[]): string[] {
    return h2hList.flatMap((e) => (e.opponentUserId ? [e.opponentUserId] : []))
}
