import { describe, expect, it } from 'vitest'

import {
    cleanGroupName, friendGroupHref, groupIdsOf, groupNameError, groupNamesOf, hasGroupCandidates, isGroupPicked, moveGroup, parseFriendGroup,
    toGroupPicks, toggleGroupPicks, type FriendGroup,
} from '@/lib/friends/groups'
import { friendJoinPath, parseFriendInviteState } from '@/lib/friends/invite'

const GROUPS: FriendGroup[] = [
    { id: 'g1', name: '화요 모임', memberIds: ['a', 'b'] },
    { id: 'g2', name: '주말반', memberIds: ['b'] },
    { id: 'g3', name: '빈 그룹', memberIds: [] },
]
const pick = (id: string) => ({ userId: id, name: `이름${id}` })

describe('그룹 이름', () => {
    it('앞뒤 공백을 떼고 연속 공백을 하나로 — DB와 같다', () => {
        expect(cleanGroupName('  화요   모임 ')).toBe('화요 모임')
    })

    it('비었거나 20자를 넘거나 내 다른 그룹과 겹치면 까닭을 말한다', () => {
        expect(groupNameError('   ')).toBe('그룹 이름을 적어 주세요.')
        expect(groupNameError('가'.repeat(21))).toContain('20자')
        expect(groupNameError('가'.repeat(20))).toBeNull()
        expect(groupNameError('abc', ['ABC'])).toBe('같은 이름의 그룹이 이미 있습니다.')
        expect(groupNameError('화요 모임', ['주말반'])).toBeNull()
    })
})

describe('주소의 ?group=', () => {
    it('내 그룹일 때만 고른다 — 모르는 값 · 배열은 전체', () => {
        expect(parseFriendGroup('g2', GROUPS)?.name).toBe('주말반')
        expect(parseFriendGroup('nope', GROUPS)).toBeNull()
        expect(parseFriendGroup(['g1'], GROUPS)).toBeNull()
        expect(parseFriendGroup(undefined, GROUPS)).toBeNull()
    })

    it('전체는 꼬리 없는 친구 화면이다', () => {
        expect(friendGroupHref(null)).toBe('/profile/friends')
        expect(friendGroupHref('g1')).toBe('/profile/friends?group=g1')
    })
})

describe('순서 옮기기', () => {
    it('한 칸 위 · 아래로 — 끝에서는 그대로', () => {
        expect(moveGroup(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
        expect(moveGroup(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b'])
        expect(moveGroup(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c'])
        expect(moveGroup(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c'])
        expect(moveGroup(['a', 'b'], 'x', 1)).toEqual(['a', 'b'])
    })
})

describe('한 친구가 든 그룹(N:M)', () => {
    it('여러 그룹에 든 친구는 모두 나온다', () => {
        expect(groupIdsOf(GROUPS, 'b')).toEqual(['g1', 'g2'])
        expect(groupNamesOf(GROUPS, 'b')).toBe('화요 모임 · 주말반')
        expect(groupIdsOf(GROUPS, 'z')).toEqual([])
        expect(groupNamesOf(GROUPS, 'z')).toBeNull()
    })
})

describe('초대 칩의 재료', () => {
    it('친구 목록에 없는 id와 빈 그룹은 뺀다', () => {
        const picks = toGroupPicks(GROUPS, [pick('a')])
        expect(picks).toEqual([{ id: 'g1', name: '화요 모임', members: [pick('a')] }])
    })
})

describe('그룹 칩으로 한 번에 고르기', () => {
    const members = [pick('a'), pick('b'), pick('c')]

    it('누르면 그 그룹을 한 번에 넣는다 — 이미 고른 사람은 겹치지 않는다', () => {
        const next = toggleGroupPicks([pick('b'), pick('x')], members, { disabledIds: [], max: 50 })
        expect(next.map((p) => p.userId)).toEqual(['b', 'x', 'a', 'c'])
        expect(isGroupPicked(next, members, [])).toBe(true)
    })

    it('다 들어 있을 때 다시 누르면 그 그룹만 뺀다', () => {
        const next = toggleGroupPicks([pick('x'), pick('a'), pick('b'), pick('c')], members, { disabledIds: [], max: 50 })
        expect(next.map((p) => p.userId)).toEqual(['x'])
    })

    it('이미 매칭에 있는 회원은 건너뛴다 — 남은 사람이 다 골라지면 눌린 모양이다', () => {
        const next = toggleGroupPicks([], members, { disabledIds: ['a'], max: 50 })
        expect(next.map((p) => p.userId)).toEqual(['b', 'c'])
        expect(isGroupPicked(next, members, ['a'])).toBe(true)
    })

    it('상한을 넘는 사람은 건너뛴다(앞사람부터)', () => {
        const next = toggleGroupPicks([pick('x')], members, { disabledIds: [], max: 3 })
        expect(next.map((p) => p.userId)).toEqual(['x', 'a', 'b'])
        expect(isGroupPicked(next, members, [])).toBe(false)
        expect(toggleGroupPicks([pick('x')], members, { disabledIds: [], max: 1 })).toEqual([pick('x')])
    })

    it('전원이 이미 참가 중이면 누를 수 없다', () => {
        expect(hasGroupCandidates(members, ['a', 'b', 'c'])).toBe(false)
        expect(isGroupPicked([], members, ['a', 'b', 'c'])).toBe(false)
        expect(hasGroupCandidates(members, ['a'])).toBe(true)
    })
})

describe('친구 초대 링크', () => {
    it('주소는 /friends/join/<토큰>', () => {
        expect(friendJoinPath('abc123')).toBe('/friends/join/abc123')
    })

    it('모르는 사이 글자는 open', () => {
        expect(parseFriendInviteState('self')).toBe('self')
        expect(parseFriendInviteState('friends')).toBe('friends')
        expect(parseFriendInviteState('whatever')).toBe('open')
        expect(parseFriendInviteState(null)).toBe('open')
    })
})
