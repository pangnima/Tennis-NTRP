import { describe, expect, it } from 'vitest'

import { lastDefinition } from '@/lib/design/testing/repo-files'

import {
    CLUB_INTRO_MAX, CLUB_LIST_TABS, CLUB_MAX_MEMBERS, CLUB_NAME_MAX, CLUB_NOTE_MAX, CLUB_ROLE_LABEL, CLUB_TABS, CLUBS_PATH, CLUBS_PER_MEMBER, CLUBS_PER_OWNER,
    clubHref, clubJoinPath, clubListHref, clubMatchNewHref, clubMemberActions, clubPostNewHref, clubPostsHref, isClubMember, isClubOfficer, leaveClubConfirm, parseClubListTab, parseClubTab,
    removeClubMemberConfirm, transferClubOwnerConfirm, validateClubInput,
} from './club'

describe('역할과 자격', () => {
    it('역할 이름은 셋 — 「방장」은 쓰지 않는다', () => {
        expect(Object.values(CLUB_ROLE_LABEL)).toEqual(['클럽장', '운영진', '회원'])
    })

    it('신청 중 · 아무 사이도 아닌 사람은 클럽 회원이 아니다', () => {
        expect(isClubMember('member')).toBe(true)
        expect(isClubMember('applied')).toBe(false)
        expect(isClubMember('none')).toBe(false)
        expect(isClubOfficer('owner')).toBe(true)
        expect(isClubOfficer('officer')).toBe(true)
        expect(isClubOfficer('member')).toBe(false)
    })

    it('클럽장은 운영진까지 내보내고 역할을 바꾼다', () => {
        expect(clubMemberActions('owner', 'member', false)).toEqual(['promote', 'transfer', 'remove'])
        expect(clubMemberActions('owner', 'officer', false)).toEqual(['demote', 'transfer', 'remove'])
    })

    it('운영진은 회원만 내보낸다 — 운영진 · 클럽장은 건드리지 못한다', () => {
        expect(clubMemberActions('officer', 'member', false)).toEqual(['remove'])
        expect(clubMemberActions('officer', 'officer', false)).toEqual([])
        expect(clubMemberActions('officer', 'owner', false)).toEqual([])
    })

    it('회원 · 클럽 밖 사람에게는 줄 메뉴가 없다 · 나 자신과 클럽장의 줄에도 없다', () => {
        expect(clubMemberActions('member', 'member', false)).toEqual([])
        expect(clubMemberActions('none', 'member', false)).toEqual([])
        expect(clubMemberActions('applied', 'member', false)).toEqual([])
        expect(clubMemberActions('owner', 'owner', true)).toEqual([])
        expect(clubMemberActions('officer', 'officer', true)).toEqual([])
    })
})

describe('입력 검증', () => {
    const ok = { name: '주말 테니스', intro: '', region: 'seoul', listed: true }

    it('이름은 다듬은 뒤 2~30자', () => {
        expect(validateClubInput(ok)).toBeNull()
        expect(validateClubInput({ ...ok, name: ' a ' })).toContain('2~30자')
        expect(validateClubInput({ ...ok, name: 'a'.repeat(CLUB_NAME_MAX + 1) })).toContain('2~30자')
        expect(validateClubInput({ ...ok, name: 'a'.repeat(CLUB_NAME_MAX) })).toBeNull()
    })

    it('소개는 200자까지 · 지역은 목록에서', () => {
        expect(validateClubInput({ ...ok, intro: 'a'.repeat(CLUB_INTRO_MAX + 1) })).toContain('200자')
        expect(validateClubInput({ ...ok, region: '' })).toBe('지역을 선택해 주세요.')
        expect(validateClubInput({ ...ok, region: 'mars' })).toBe('지역을 선택해 주세요.')
    })
})

describe('주소', () => {
    it('목록의 첫 탭은 꼬리가 없다 · 찾기는 검색어와 지역을 주소에 싣는다', () => {
        expect(CLUB_LIST_TABS.map((t) => t.label)).toEqual(['내 클럽', '클럽 찾기'])
        expect(clubListHref('mine')).toBe(CLUBS_PATH)
        expect(clubListHref('find')).toBe('/clubs?tab=find')
        expect(clubListHref('find', { q: ' 주말 ', region: 'seoul' })).toBe('/clubs?tab=find&q=%EC%A3%BC%EB%A7%90&region=seoul')
        expect(clubListHref('find', { q: '  ', region: null })).toBe('/clubs?tab=find')
    })

    it('모르는 탭 · 배열은 기본 탭이다', () => {
        expect(parseClubListTab('find')).toBe('find')
        expect(parseClubListTab('nope')).toBe('mine')
        expect(parseClubListTab(['find', 'mine'])).toBe('mine')
        expect(parseClubTab('members')).toBe('members')
        expect(parseClubTab('nope')).toBe(parseClubTab(undefined))
    })

    it('클럽 화면의 기본 탭은 꼬리가 없다 · 초대 링크는 토큰을 주소 글자로 바꾼다', () => {
        expect(clubHref('abc', parseClubTab(undefined))).toBe('/clubs/abc')
        expect(clubJoinPath('a/b')).toBe('/clubs/join/a%2Fb')
    })

    it('클럽 화면의 탭은 매칭(기본) · 글 · 회원 · 랭킹(0159)이다 — 클럽 매칭 만들기는 매칭 만들기 폼에 클럽을 실어 보낸다(0152)', () => {
        expect(CLUB_TABS.map((t) => t.key)).toEqual(['matches', 'posts', 'members', 'ranking'])
        expect(clubHref('abc', 'ranking')).toBe('/clubs/abc?tab=ranking')
        expect(parseClubTab(undefined)).toBe('matches')
        expect(clubHref('abc', 'matches')).toBe('/clubs/abc')
        expect(clubHref('abc', 'members')).toBe('/clubs/abc?tab=members')
        expect(clubMatchNewHref('abc')).toBe('/matches/new?club=abc')
    })

    it('글 탭(0153) — 더 보기는 `n`을 늘리고 첫 쪽은 주소에 싣지 않는다 · 글쓰기는 글쓰기 폼에 클럽을 실어 보낸다', () => {
        expect(clubPostsHref('abc')).toBe('/clubs/abc?tab=posts')
        expect(clubPostsHref('abc', 20, 20)).toBe('/clubs/abc?tab=posts')
        expect(clubPostsHref('abc', 40, 20)).toBe('/clubs/abc?tab=posts&n=40')
        expect(clubPostNewHref('a b')).toBe('/community/new?club=a%20b')
    })
})

describe('문구', () => {
    it('나가기 확인 — 마지막 한 명 · 클럽장 · 그 밖이 서로 다른 일을 말한다', () => {
        expect(leaveClubConfirm('owner', 1).description).toContain('닫힙니다')
        expect(leaveClubConfirm('owner', 3).description).toContain('이어받습니다')
        expect(leaveClubConfirm('member', 3).description).toContain('더 볼 수 없습니다')
        expect(leaveClubConfirm('member', 3).confirmLabel).toBe('클럽 나가기')
    })

    it('내보내기 · 넘기기 확인은 이름을 부른다 — 물러난 말(강퇴)을 쓰지 않는다', () => {
        const remove = removeClubMemberConfirm('테니스왕')
        expect(remove.title).toBe('테니스왕님을 클럽에서 내보낼까요?')
        expect(remove.description).toContain('알리지 않')
        expect(remove.confirmLabel).toBe('내보내기')
        expect(transferClubOwnerConfirm('테니스왕').title).toBe('테니스왕님에게 클럽장을 넘길까요?')
        for (const text of [remove.title, remove.description]) expect(text).not.toContain('강퇴')
    })
})

describe('DB의 거울', () => {
    it('클럽 회원 상한은 apply_club · join_club · decide_club_application의 수와 같다', () => {
        for (const fn of ['apply_club', 'join_club', 'decide_club_application']) {
            expect(lastDefinition(fn).sql, fn).toContain(`>= ${CLUB_MAX_MEMBERS} then raise exception 'club_full'`)
        }
    })

    it('한 사람의 클럽 수 · 클럽장 수 상한', () => {
        expect(lastDefinition('assert_club_room').sql).toMatch(new RegExp(`>= ${CLUBS_PER_MEMBER} then\\s+raise exception 'club_limit'`))
        expect(lastDefinition('create_club').sql).toMatch(new RegExp(`cm\\.role = 'owner'\\) >= ${CLUBS_PER_OWNER} then\\s+raise exception 'club_owner_limit'`))
    })

    it('이름 · 소개 · 가입 인사의 길이', () => {
        const input = lastDefinition('assert_club_input').sql
        expect(input).toContain(`not between 2 and ${CLUB_NAME_MAX} then raise exception 'invalid_club_name'`)
        expect(input).toContain(`char_length(p_intro) > ${CLUB_INTRO_MAX} then raise exception 'invalid_club_intro'`)
        expect(lastDefinition('apply_club').sql).toContain(`char_length(v_note) > ${CLUB_NOTE_MAX} then raise exception 'invalid_club_note'`)
    })
})
