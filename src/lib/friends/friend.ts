/**
 * 친구(0144, 오너 결정 12-24)의 순수 규칙 — 요청 → 수락하면 서로 친구. 화면 · 액션 · 알림이 함께 읽는다.
 * 친구에게만 열리는 정보는 없다(통계 비공개는 친구에게도 비공개) — 초대와 통계로 가는 지름길이다.
 */
import { withHonorific } from '@/lib/profile/nickname'

/** 친구 화면(메뉴 없음 — 내 정보의 「친구」 카드 · 친구 요청 알림으로 들어간다) */
export const FRIENDS_PATH = '/profile/friends'

/** 나와 한 회원의 사이 — 넷뿐이다. `sent` = 내가 요청하고 기다리는 중 · `received` = 상대의 요청이 와 있다 */
export type FriendState = 'none' | 'sent' | 'received' | 'friends'

export const FRIEND_TABS = [
    { key: 'friends', label: '친구' },
    { key: 'received', label: '받은 요청' },
    { key: 'sent', label: '보낸 요청' },
] as const
export type FriendTab = (typeof FRIEND_TABS)[number]['key']

export function parseFriendTab(raw: string | string[] | undefined | null): FriendTab {
    return FRIEND_TABS.find((t) => t.key === raw)?.key ?? 'friends'
}

export function friendTabHref(tab: FriendTab): string {
    return tab === 'friends' ? FRIENDS_PATH : `${FRIENDS_PATH}?tab=${tab}`
}

/** 친구 요청 알림이 가는 곳 */
export const FRIENDS_RECEIVED_PATH = friendTabHref('received')

/** 친구 상한 — DB `request_friend` · `respond_friend_request`의 거울(`friend_limit`) */
export const FRIENDS_MAX = 300

/** 요청을 보낸 뒤의 알림 — RPC가 돌려준 상태로 가른다(`friends` = 상대의 요청이 와 있어 바로 친구가 됐다 · 이미 친구였다) */
export function requestedToast(status: string | null | undefined): string {
    return status === 'friends' ? '서로 친구입니다' : '친구 요청을 보냈습니다'
}

/** [친구 해제]의 확인 팝업 — 상대에게 알리지 않는다 */
export function unfriendConfirm(name: string): { title: string; description: string; confirmLabel: string } {
    return {
        title: `${withHonorific(name)}을 친구에서 뺄까요?`,
        description: '서로의 친구 목록에서 빠집니다. 상대에게 알리지 않으며, 다시 친구가 되려면 요청부터 다시 보냅니다.',
        confirmLabel: '친구 해제',
    }
}

/** 탭마다의 빈 자리 문구 */
export const FRIEND_EMPTY: Record<FriendTab, { title: string; description: string }> = {
    friends: { title: '아직 친구가 없습니다', description: '함께 친 회원의 통계 화면에서 [친구 요청]을 보내 보세요. 상대가 친구를 맺으면 서로의 목록에 올라갑니다.' },
    received: { title: '받은 요청이 없습니다', description: '요청이 오면 알림으로 알려 드립니다.' },
    sent: { title: '보낸 요청이 없습니다', description: '상대가 친구를 맺으면 알림으로 알려 드립니다.' },
}
