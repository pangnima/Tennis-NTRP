/**
 * 클럽(P8, 0151 — 오너 결정 11-27 · 12-24)의 순수 규칙 — 화면 · 액션 · 알림이 함께 읽는다.
 *
 * **클럽 = 명단 + 꼬리표.** 여기서 다루는 것은 명단과 가입뿐이다. 글과 매칭은 제자리에 클럽 꼬리표만 단다.
 * 역할은 셋(클럽장 · 운영진 · 회원)이고, 자격 술어는 DB `lock_club_role` · `remove_club_member` · `set_club_role`의 거울이다.
 * 클럽 밖 사람을 「비회원」이라 부르지 않는다(그 말은 계정 없는 선수다) · 「탈퇴」는 계정에만 쓴다(클럽은 [클럽 나가기]).
 */
import { isClubRegion } from '@/lib/clubs/regions'
import { withHonorific } from '@/lib/profile/nickname'

export const CLUBS_PATH = '/clubs'
export const CLUB_NEW_PATH = `${CLUBS_PATH}/new`

// ── 역할 ─────────────────────────────────────────────────────────────
export type ClubRole = 'owner' | 'officer' | 'member'
export const CLUB_ROLE_LABEL: Record<ClubRole, string> = { owner: '클럽장', officer: '운영진', member: '회원' }

export function isClubRole(raw: unknown): raw is ClubRole {
    return raw === 'owner' || raw === 'officer' || raw === 'member'
}

/** 나와 한 클럽의 사이 — 역할 셋 · 신청 중 · 아무 사이도 아님 */
export type ClubStanding = ClubRole | 'applied' | 'none'

export function isClubMember(standing: ClubStanding): standing is ClubRole {
    return isClubRole(standing)
}

/** 가입 신청을 승인 · 거절하고 초대 링크를 건네는 사람 — 클럽장 · 운영진 */
export function isClubOfficer(standing: ClubStanding): boolean {
    return standing === 'owner' || standing === 'officer'
}

/** 명단의 순서 — 클럽장 → 운영진 → 회원(같은 역할 안에서는 가입 순) */
export const CLUB_ROLE_ORDER: Record<ClubRole, number> = { owner: 0, officer: 1, member: 2 }

/** 명단의 한 줄에 내가 할 수 있는 일 — 운영진은 회원을 내보내고, 클럽장은 운영진까지 내보내고 역할을 바꾼다 */
export type ClubMemberAction = 'promote' | 'demote' | 'transfer' | 'remove'

export function clubMemberActions(viewer: ClubStanding, target: ClubRole, isSelf: boolean): ClubMemberAction[] {
    if (isSelf || target === 'owner') return []
    if (viewer === 'owner') return [target === 'officer' ? 'demote' : 'promote', 'transfer', 'remove']
    if (viewer === 'officer' && target === 'member') return ['remove']
    return []
}

// ── 상한 · 입력 ──────────────────────────────────────────────────────
/** 클럽 회원 상한 — DB의 거울(`club_full`) */
export const CLUB_MAX_MEMBERS = 200
/** 한 사람이 들 수 있는 클럽 수(`club_limit`) · 한 사람이 클럽장인 클럽 수(`club_owner_limit`) */
export const CLUBS_PER_MEMBER = 20
export const CLUBS_PER_OWNER = 5

export const CLUB_NAME_MIN = 2
export const CLUB_NAME_MAX = 30
export const CLUB_INTRO_MAX = 200
/** 가입 신청에 붙이는 한 줄 인사 */
export const CLUB_NOTE_MAX = 100

export type ClubInput = { name: string; intro: string; region: string; listed: boolean }

/** 폼 · 액션이 함께 보는 검증 — 통과하면 null. DB `assert_club_input`이 같은 것을 다시 본다 */
export function validateClubInput(input: ClubInput): string | null {
    const name = input.name.trim()
    if (name.length < CLUB_NAME_MIN || name.length > CLUB_NAME_MAX) return `클럽 이름을 ${CLUB_NAME_MIN}~${CLUB_NAME_MAX}자로 입력해 주세요.`
    if (input.intro.trim().length > CLUB_INTRO_MAX) return `소개는 ${CLUB_INTRO_MAX}자까지 쓸 수 있습니다.`
    if (!isClubRegion(input.region)) return '지역을 선택해 주세요.'
    return null
}

// ── 주소 ─────────────────────────────────────────────────────────────
/** `/clubs`의 탭 — 내 클럽(가입한 클럽 + 승인을 기다리는 신청) · 클럽 찾기(공개 클럽) */
export const CLUB_LIST_TABS = [
    { key: 'mine', label: '내 클럽' },
    { key: 'find', label: '클럽 찾기' },
] as const
export type ClubListTab = (typeof CLUB_LIST_TABS)[number]['key']

export function parseClubListTab(raw: string | string[] | undefined | null): ClubListTab {
    return CLUB_LIST_TABS.find((t) => t.key === raw)?.key ?? 'mine'
}

/** 찾기의 거르기는 주소가 상태다 — 이름 검색 `q` · 지역 `region` */
export function clubListHref(tab: ClubListTab, filter: { q?: string; region?: string | null } = {}): string {
    if (tab === 'mine') return CLUBS_PATH
    const params = new URLSearchParams({ tab })
    if (filter.q?.trim()) params.set('q', filter.q.trim())
    if (filter.region) params.set('region', filter.region)
    return `${CLUBS_PATH}?${params.toString()}`
}

/** 클럽 화면의 탭 — 첫 탭이 기본이다(주소에 꼬리가 없다). 매칭(0152) · 글(0153) · 회원 · 랭킹(0159 — `lib/clubs/ranking.ts`) */
export const CLUB_TABS = [
    { key: 'matches', label: '매칭' },
    { key: 'posts', label: '글' },
    { key: 'members', label: '회원' },
    { key: 'ranking', label: '랭킹' },
] as const
export type ClubTab = (typeof CLUB_TABS)[number]['key']
const DEFAULT_CLUB_TAB: ClubTab = CLUB_TABS[0].key

export function parseClubTab(raw: string | string[] | undefined | null): ClubTab {
    return CLUB_TABS.find((t) => t.key === raw)?.key ?? DEFAULT_CLUB_TAB
}

export function clubHref(clubId: string, tab: ClubTab = DEFAULT_CLUB_TAB): string {
    return tab === DEFAULT_CLUB_TAB ? `${CLUBS_PATH}/${clubId}` : `${CLUBS_PATH}/${clubId}?tab=${tab}`
}

export function clubEditHref(clubId: string): string {
    return `${CLUBS_PATH}/${clubId}/edit`
}

/** [클럽 매칭 만들기]의 주소(0152) — 매칭 만들기 폼이 꼬리의 클럽을 읽어 공개 범위를 「클럽 회원만 │ 전체 공개」로 바꾼다 */
export function clubMatchNewHref(clubId: string): string {
    return `/matches/new?club=${encodeURIComponent(clubId)}`
}

/** 글 탭의 주소(0153) — [더 보기]가 `n`을 늘린다. 첫 쪽(`page` 이하)은 주소에 싣지 않는다 */
export function clubPostsHref(clubId: string, shown = 0, page = 0): string {
    const base = clubHref(clubId, 'posts')
    return shown > page ? `${base}&n=${shown}` : base
}

/** 클럽 [글쓰기]의 주소(0153) — 글쓰기 폼이 꼬리의 클럽을 읽어 말머리를 「일반 │ 공지」로 바꾼다. 글은 제자리(`/community/[id]`)에 산다 */
export function clubPostNewHref(clubId: string): string {
    return `/community/new?club=${encodeURIComponent(clubId)}`
}

/** 이 클럽의 알림 끄기(0159) — 끄면 받지 않는 것은 새 매칭 · 새 공지 둘뿐이다(가입 신청 · 내 자격이 바뀐 것은 그대로 온다) */
export const CLUB_MUTE_LABEL = { on: '알림 끄기', off: '알림 켜기' } as const
export const CLUB_MUTE_DONE = {
    muted: '이 클럽의 새 매칭 · 새 공지 알림을 껐습니다',
    unmuted: '이 클럽의 새 매칭 · 새 공지 알림을 켰습니다',
} as const

/** 초대 링크의 주소 — 비로그인에게도 열린다(`lib/auth/protected-paths.ts`의 예외) */
export function clubJoinPath(token: string): string {
    return `${CLUBS_PATH}/join/${encodeURIComponent(token)}`
}

// ── 문구 ─────────────────────────────────────────────────────────────
type Confirm = { title: string; description: string; confirmLabel: string }

/**
 * [클럽 나가기]의 확인 — 나가면 무슨 일이 생기는지 미리 말한다.
 * 마지막 한 명이면 클럽이 닫히고, 클럽장이면 가장 오래된 운영진(없으면 회원)이 잇는다(DB `drop_club_member`).
 */
export function leaveClubConfirm(role: ClubRole, memberCount: number): Confirm {
    const base = { title: '클럽을 나갈까요?', confirmLabel: '클럽 나가기' }
    if (memberCount <= 1) return { ...base, description: '마지막 회원이 나가면 클럽이 닫힙니다. 닫힌 클럽은 다시 열 수 없습니다.' }
    if (role === 'owner') {
        return { ...base, description: '가장 오래된 운영진(없으면 회원)이 클럽장을 이어받습니다. 직접 정하려면 나가기 전에 클럽장을 넘겨 주세요.' }
    }
    return { ...base, description: '클럽 회원에게만 보이는 것을 더 볼 수 없습니다. 다시 들어오려면 가입 신청이나 초대 링크가 필요합니다.' }
}

/** [내보내기]의 확인 — 상대에게 알리지 않는다. 다시 들어오는 것을 막지 않는다 */
export function removeClubMemberConfirm(name: string): Confirm {
    return {
        title: `${withHonorific(name)}을 클럽에서 내보낼까요?`,
        description: '상대에게 알리지 않습니다. 내보낸 뒤에도 가입 신청이나 초대 링크로 다시 들어올 수 있습니다.',
        confirmLabel: '내보내기',
    }
}

/** [클럽장 넘기기]의 확인 — 넘기는 즉시 바뀐다(받는 쪽의 답을 기다리지 않는다) */
export function transferClubOwnerConfirm(name: string): Confirm {
    return {
        title: `${withHonorific(name)}에게 클럽장을 넘길까요?`,
        description: '넘기는 즉시 바뀌고, 나는 운영진으로 남습니다. 되돌리려면 새 클럽장이 다시 넘겨야 합니다.',
        confirmLabel: '클럽장 넘기기',
    }
}

/** 명단의 줄 메뉴 — 항목 이름 */
export const CLUB_MEMBER_ACTION_LABEL: Record<ClubMemberAction, string> = {
    promote: '운영진 지정',
    demote: '운영진 해제',
    transfer: '클럽장 넘기기',
    remove: '내보내기',
}

/** 매칭 탭의 빈 자리(0152) */
export const CLUB_MATCHES_EMPTY = {
    title: '아직 클럽 매칭이 없습니다',
    description: '클럽 회원끼리 칠 매칭을 열어 보세요. 만들면 클럽 회원에게 알림이 갑니다.',
}

/** 글 탭의 빈 자리(0153) */
export const CLUB_POSTS_EMPTY = {
    title: '아직 클럽 글이 없습니다',
    description: '클럽 회원만 읽는 글입니다. 모임 소식이나 이야기를 적어 보세요.',
}

/** 「회원 12명」 — 찾기 목록 · 클럽 머리 · 초대 카드가 같은 글자로 말한다 */
export function clubMemberCountLabel(count: number): string {
    return `회원 ${count}명`
}

/** 탭마다의 빈 자리 문구 */
export const CLUB_LIST_EMPTY: Record<ClubListTab, { title: string; description: string }> = {
    mine: { title: '아직 가입한 클럽이 없습니다', description: '클럽은 자주 함께 치는 사람들의 모임입니다. 클럽 찾기에서 공개 클럽에 가입 신청을 하거나, 초대 링크를 받아 들어올 수 있습니다.' },
    find: { title: '찾는 클럽이 없습니다', description: '이름이나 지역을 바꿔 보세요. 비공개 클럽은 초대 링크로만 들어갑니다.' },
}
