import { describe, expect, it } from 'vitest'

import { lastDefinition } from '@/lib/design/testing/repo-files'
import {
    FRIEND_SEARCH_LIMIT, FRIEND_SEARCH_MIN, FRIENDS_MAX, FRIENDS_PATH, FRIENDS_RECEIVED_PATH, friendSearchError, friendSearchNote, friendTabHref,
    parseFriendState, parseFriendTab, playedTogetherNote, requestedToast, unfriendConfirm,
} from './friend'

describe('친구 화면의 탭', () => {
    it('모르는 값 · 배열은 「친구」 탭이다', () => {
        expect(parseFriendTab('received')).toBe('received')
        expect(parseFriendTab('nope')).toBe('friends')
        expect(parseFriendTab(['sent', 'received'])).toBe('friends')
        expect(parseFriendTab(undefined)).toBe('friends')
    })
    it('첫 탭은 주소에 꼬리가 없다 · 요청 알림은 받은 요청으로 간다', () => {
        expect(friendTabHref('friends')).toBe(FRIENDS_PATH)
        expect(FRIENDS_RECEIVED_PATH).toBe('/profile/friends?tab=received')
    })
})

describe('친구 문구', () => {
    it('상대의 요청이 와 있었거나 이미 친구면 요청을 보냈다고 말하지 않는다', () => {
        expect(requestedToast('friends')).toBe('서로 친구입니다')
        expect(requestedToast('requested')).toBe('친구 요청을 보냈습니다')
        expect(requestedToast(null)).toBe('친구 요청을 보냈습니다')
    })
    it('해제 확인은 이름을 부르고 알리지 않는다고 말한다', () => {
        const c = unfriendConfirm('테니스왕')
        expect(c.title).toBe('테니스왕님을 친구에서 뺄까요?')
        expect(c.description).toContain('알리지 않')
    })
})

describe('친구 찾기(0157)', () => {
    it('검색어는 두 글자부터 — 공백만 늘린 글자는 세지 않는다', () => {
        expect(friendSearchError('김')).toContain('2글자')
        expect(friendSearchError(' 김  ')).toContain('2글자')
        expect(friendSearchError('김민')).toBeNull()
        expect(friendSearchError('a b')).toBeNull()
    })
    it('결과가 없거나 상한에 걸리면 한 줄로 말한다', () => {
        expect(friendSearchNote(0)).toContain('찾는 회원이 없습니다')
        expect(friendSearchNote(3)).toBeNull()
        expect(friendSearchNote(FRIEND_SEARCH_LIMIT)).toContain('15명까지만')
    })
    it('모르는 사이 글자는 「사이 없음」이다', () => {
        expect(parseFriendState('friends')).toBe('friends')
        expect(parseFriendState('sent')).toBe('sent')
        expect(parseFriendState('received')).toBe('received')
        expect(parseFriendState('blocked_policy')).toBe('none')
        expect(parseFriendState(null)).toBe('none')
    })
    it('추천 줄의 까닭은 게임 수다', () => {
        expect(playedTogetherNote(3)).toBe('함께 3게임')
    })
})

describe('DB의 거울', () => {
    it('검색의 최소 글자 · 상한은 search_friends_candidates의 수와 같다', () => {
        const { sql } = lastDefinition('search_friends_candidates')
        expect(sql).toContain(`char_length(v_query) < ${FRIEND_SEARCH_MIN} then`)
        expect(sql).toContain(`limit ${FRIEND_SEARCH_LIMIT};`)
    })
    it('친구 상한은 request_friend의 수와 같다', () => {
        const { sql } = lastDefinition('request_friend')
        expect(sql).toContain(`>= ${FRIENDS_MAX} then`)
    })
})
