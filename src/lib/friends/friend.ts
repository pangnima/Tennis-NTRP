/**
 * 친구(0144, 오너 결정 12-24)의 순수 규칙 — 요청 → 수락하면 서로 친구. 화면 · 액션 · 알림이 함께 읽는다.
 * 친구에게만 열리는 정보는 없다(통계 비공개는 친구에게도 비공개) — 초대와 통계로 가는 지름길이다.
 */
import { withHonorific } from '@/lib/profile/nickname'

/** 친구 화면 — 사이드바 · 서랍의 「친구」(12-25) · 내 정보의 「친구」 카드 · 친구 요청 알림으로 들어간다 */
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

// ── 친구 찾기(0157) ──────────────────────────────────────────────────
/** 검색어의 최소 길이 · 한 번에 보이는 결과 — DB `search_friends_candidates`의 거울 */
export const FRIEND_SEARCH_MIN = 2
export const FRIEND_SEARCH_LIMIT = 15
/** 「함께 친 회원」을 처음에 몇 명 보이나 — 나머지는 [더 보기](DB는 10명까지 준다) */
export const FRIEND_SUGGEST_SHOWN = 5

/**
 * 친구가 될 수 있는 회원 한 줄 — 검색 결과와 「함께 친 회원」이 같은 모양이다. 이름은 서버가 가린 라벨(「닉네임(김*수)」).
 * `accepts` = 그 회원이 새 친구 요청을 받는가(「친구 요청 받기」 스위치, 0147) — 사이가 없는데 받지 않으면 버튼 대신 한 줄이 선다.
 */
export type FriendCandidate = {
    id: string
    label: string
    nickname: string
    profileImage?: string
    state: FriendState
    accepts: boolean
    /** 이름 옆의 작은 글자 — 「함께 3게임」 */
    note?: string
}

/** RPC가 준 사이 글자 — 모르는 값은 「사이 없음」 */
export function parseFriendState(raw: string | null | undefined): FriendState {
    return raw === 'friends' || raw === 'sent' || raw === 'received' ? raw : 'none'
}

/** 조회 전에 — 검색어가 짧으면 까닭을 돌려준다(통과하면 null). 공백은 세지 않는다 */
export function friendSearchError(query: string): string | null {
    return query.trim().replace(/\s+/g, ' ').length < FRIEND_SEARCH_MIN ? `닉네임이나 이름을 ${FRIEND_SEARCH_MIN}글자 이상 입력해 주세요.` : null
}

/** 조회 뒤에 — 결과 아래 한 줄(없으면 null). 상한에 걸렸으면 더 좁히라고 말한다 */
export function friendSearchNote(count: number): string | null {
    if (count === 0) return '찾는 회원이 없습니다. 닉네임이나 이름을 다시 확인해 주세요.'
    return count >= FRIEND_SEARCH_LIMIT ? `${FRIEND_SEARCH_LIMIT}명까지만 보입니다. 검색어를 더 길게 적어 보세요.` : null
}

export const FRIEND_POLICY_CLOSED = '친구 요청을 받지 않는 회원'

/** 「함께 3게임」 — 추천 줄의 까닭 */
export function playedTogetherNote(games: number): string {
    return `함께 ${games}게임`
}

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

/** 그룹으로 거른 친구 탭이 비었을 때(0158) */
export const FRIEND_GROUP_EMPTY = { title: '이 그룹에 든 친구가 없습니다', description: '친구 줄의 「⋯」에서 그룹 지정을 눌러 넣어 보세요.' } as const

/** 탭마다의 빈 자리 문구 */
export const FRIEND_EMPTY: Record<FriendTab, { title: string; description: string }> = {
    friends: { title: '아직 친구가 없습니다', description: '위의 「친구 찾기」에서 닉네임으로 찾거나 함께 친 회원에게 [친구 요청]을 보내 보세요. 상대가 친구를 맺으면 서로의 목록에 올라갑니다.' },
    received: { title: '받은 요청이 없습니다', description: '요청이 오면 알림으로 알려 드립니다.' },
    sent: { title: '보낸 요청이 없습니다', description: '상대가 친구를 맺으면 알림으로 알려 드립니다.' },
}
