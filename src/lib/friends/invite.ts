/**
 * 친구 초대 링크(0158, 오너 결정 12-25)의 순수 규칙 — 링크를 연 회원이 [친구 맺기]를 누르면 요청 · 승인 없이 바로 서로 친구가 된다.
 * 링크는 회원당 하나다(다시 만들면 예전 링크는 무효 · 끄면 닫힌다). **로그인한 회원만** 연다 — 비로그인은 로그인 뒤 그 주소로 돌아온다.
 */

/** 초대 링크의 주소 앞부분 — `(main)` 밖의 얇은 화면(`app/friends/join/[token]`) */
export const FRIEND_JOIN_PREFIX = '/friends/join/'

export function friendJoinPath(token: string): string {
    return `${FRIEND_JOIN_PREFIX}${encodeURIComponent(token)}`
}

/** 링크를 연 나와 주인의 사이 — `self` 내 링크 · `friends` 이미 친구 · `open` 맺을 수 있다 */
export type FriendInviteState = 'self' | 'friends' | 'open'

/** 링크로 읽은 주인 — 이름은 서버가 가린 라벨이다(「닉네임(김*수)」) */
export type FriendInvite = { userId: string; label: string; nickname: string; profileImage?: string; state: FriendInviteState }

/** RPC가 준 사이 글자 — 모르는 값은 `open`(맺기를 눌러도 DB가 다시 본다) */
export function parseFriendInviteState(raw: unknown): FriendInviteState {
    return raw === 'self' || raw === 'friends' ? raw : 'open'
}

/** 초대 화면의 제목 — 내 링크를 내가 열었으면 「받았습니다」라고 하지 않는다 */
export const FRIEND_INVITE_TITLE: Record<FriendInviteState, string> = {
    open: '친구 초대를 받았습니다',
    friends: '친구 초대를 받았습니다',
    self: '내 친구 초대 링크',
}

/** 초대 화면의 안내 한 줄 — 사이마다 */
export const FRIEND_INVITE_GUIDE: Record<FriendInviteState, string> = {
    open: '초대받은 링크입니다. 친구를 맺으면 바로 서로의 친구 목록에 올라갑니다.',
    friends: '이미 친구입니다.',
    self: '내 초대 링크입니다. 이 주소를 친구가 될 회원에게 건네 주세요.',
}

/** 열 수 없는 링크 — 없는 · 꺼진 · 다시 만들어진 링크와 탈퇴 · 차단을 가르지 않는다 */
export const FRIEND_INVITE_CLOSED = {
    title: '초대 링크를 열 수 없습니다',
    description: '링크가 꺼졌거나 다시 만들어졌습니다. 링크를 건넨 분에게 새 링크를 부탁해 주세요',
} as const
