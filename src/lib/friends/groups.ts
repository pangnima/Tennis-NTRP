/**
 * 친구 그룹(0158, 오너 결정 12-25)의 순수 규칙 — 친구를 「화요 모임」처럼 묶어 두고 매칭에 한 번에 부른다.
 * **주인만 본다**(친구에게도 보이지 않고 알리지 않는다). 한 친구가 여러 그룹에 든다(N:M). 화면 · 액션이 함께 읽는다.
 */
import { FRIENDS_PATH } from '@/lib/friends/friend'

/** 그룹 관리 화면 — 친구 화면의 [그룹 관리]로 들어간다 */
export const FRIEND_GROUPS_PATH = `${FRIENDS_PATH}/groups`

/** 상한 — DB `create_friend_group`(`friend_group_limit`) · `friend_group_name`(`invalid_friend_group_name`)의 거울 */
export const FRIEND_GROUP_MAX = 20
export const FRIEND_GROUP_NAME_MAX = 20

/** 내 그룹 하나 — `memberIds` = 그 그룹에 든 친구(친구가 아니게 되면 DB가 뺀다) */
export type FriendGroup = { id: string; name: string; memberIds: string[] }

/** 초대 칩이 읽는 한 사람 — `MemberPick`과 같은 모양 */
export type GroupPick = { userId: string; name: string }
/** 매칭 초대의 「친구 그룹」 칩 하나 — 이름과 그 그룹의 친구(라벨은 서버가 가린 것) */
export type FriendGroupPicks = { id: string; name: string; members: GroupPick[] }
/** [회원 초대] 팝업이 한 번에 받는 재료 — 최근 함께 친 사람 · 친구 · 친구 그룹 */
export type InvitePool = { recentPartners: GroupPick[]; friends: GroupPick[]; groups: FriendGroupPicks[] }
export const EMPTY_INVITE_POOL: InvitePool = { recentPartners: [], friends: [], groups: [] }

/** 이름 다듬기 — 앞뒤 공백을 떼고 연속 공백을 하나로(DB `friend_group_name`과 같다) */
export function cleanGroupName(raw: string): string {
    return raw.trim().replace(/\s+/g, ' ')
}

/** 저장 전에 — 이름이 비었거나 길거나 내 다른 그룹과 겹치면 까닭을 돌려준다(통과하면 null). 겹침은 대소문자를 가리지 않는다 */
export function groupNameError(raw: string, taken: string[] = []): string | null {
    const name = cleanGroupName(raw)
    if (name.length < 1) return '그룹 이름을 적어 주세요.'
    if (name.length > FRIEND_GROUP_NAME_MAX) return `그룹 이름은 ${FRIEND_GROUP_NAME_MAX}자까지 적을 수 있습니다.`
    return taken.some((t) => t.toLowerCase() === name.toLowerCase()) ? '같은 이름의 그룹이 이미 있습니다.' : null
}

/** 주소의 `?group=` — 내 그룹일 때만 그 그룹, 아니면 null(= 전체) */
export function parseFriendGroup(raw: string | string[] | undefined | null, groups: FriendGroup[]): FriendGroup | null {
    return typeof raw === 'string' ? groups.find((g) => g.id === raw) ?? null : null
}

/** 친구 탭을 그룹으로 거른 주소 — null이면 전체 */
export function friendGroupHref(groupId: string | null): string {
    return groupId ? `${FRIENDS_PATH}?group=${groupId}` : FRIENDS_PATH
}

/** 한 칸 위(-1) · 아래(+1)로 옮긴 순서 — 끝에서 더 못 가면 그대로 */
export function moveGroup(ids: string[], id: string, step: -1 | 1): string[] {
    const from = ids.indexOf(id)
    const to = from + step
    if (from < 0 || to < 0 || to >= ids.length) return ids
    const next = [...ids]
    next[from] = ids[to]
    next[to] = id
    return next
}

/** 이 친구가 든 그룹의 id — [그룹 지정] 팝업의 처음 체크 */
export function groupIdsOf(groups: FriendGroup[], friendId: string): string[] {
    return groups.filter((g) => g.memberIds.includes(friendId)).map((g) => g.id)
}

/** 이 친구가 든 그룹의 이름 — 친구 줄의 작은 글자(「화요 모임 · 주말반」). 없으면 null */
export function groupNamesOf(groups: FriendGroup[], friendId: string): string | null {
    const names = groups.filter((g) => g.memberIds.includes(friendId)).map((g) => g.name)
    return names.length > 0 ? names.join(' · ') : null
}

/** 그룹마다 초대 칩의 재료로 — 친구 목록에 없는 id(탈퇴 직후의 한 줄)와 빈 그룹은 뺀다 */
export function toGroupPicks(groups: FriendGroup[], friends: GroupPick[]): FriendGroupPicks[] {
    const byId = new Map(friends.map((f) => [f.userId, f]))
    return groups
        .map((g) => ({ id: g.id, name: g.name, members: g.memberIds.flatMap((id) => byId.get(id) ?? []) }))
        .filter((g) => g.members.length > 0)
}

/** 그 그룹에서 지금 고를 수 있는 사람 — 이미 매칭에 있는 회원은 뺀다 */
function selectable(members: GroupPick[], disabledIds: string[]): GroupPick[] {
    return members.filter((m) => !disabledIds.includes(m.userId))
}

/** 그룹 칩이 눌린 모양인가 — 고를 수 있는 사람이 모두 골라졌을 때만 */
export function isGroupPicked(picks: GroupPick[], members: GroupPick[], disabledIds: string[]): boolean {
    const open = selectable(members, disabledIds)
    const picked = new Set(picks.map((p) => p.userId))
    return open.length > 0 && open.every((m) => picked.has(m.userId))
}

/** 그룹 칩을 누를 수 있나 — 고를 사람이 한 명도 없으면(전원 이미 참가 중) 막는다 */
export function hasGroupCandidates(members: GroupPick[], disabledIds: string[]): boolean {
    return selectable(members, disabledIds).length > 0
}

/**
 * 그룹 칩을 눌렀을 때의 고른 목록 — 그 그룹을 **한 번에** 넣고, 이미 다 들어 있으면 한 번에 뺀다.
 * 이미 매칭에 있는 회원은 건너뛰고, 상한(`max`)을 넘는 사람도 건너뛴다(앞사람부터 담는다). 검색 · 다른 칩으로 고른 사람은 그대로다.
 */
export function toggleGroupPicks(picks: GroupPick[], members: GroupPick[], opts: { disabledIds: string[]; max: number }): GroupPick[] {
    const open = selectable(members, opts.disabledIds)
    if (isGroupPicked(picks, members, opts.disabledIds)) {
        const drop = new Set(open.map((m) => m.userId))
        return picks.filter((p) => !drop.has(p.userId))
    }
    const picked = new Set(picks.map((p) => p.userId))
    const added = open.filter((m) => !picked.has(m.userId)).slice(0, Math.max(opts.max - picks.length, 0))
    return [...picks, ...added.map((m) => ({ userId: m.userId, name: m.name }))]
}

/** 그룹 [삭제]의 확인 팝업 — 묶음만 지운다 */
export function deleteGroupConfirm(name: string): { title: string; description: string; confirmLabel: string } {
    return {
        title: `「${name}」 그룹을 삭제할까요?`,
        description: '그룹만 지워집니다. 그 안의 친구는 그대로 친구입니다.',
        confirmLabel: '그룹 삭제',
    }
}

/** 그룹 화면 머리의 「3/20개」 */
export function groupCountLabel(count: number): string {
    return `${count}/${FRIEND_GROUP_MAX}개`
}
