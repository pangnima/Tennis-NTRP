import { describe, expect, it } from 'vitest'

import { lastDefinition } from '@/lib/design/testing/repo-files'
import { FRIENDS_MAX, FRIENDS_PATH, FRIENDS_RECEIVED_PATH, friendTabHref, parseFriendTab, requestedToast, unfriendConfirm } from './friend'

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

describe('DB의 거울', () => {
    it('친구 상한은 request_friend의 수와 같다', () => {
        const { sql } = lastDefinition('request_friend')
        expect(sql).toContain(`>= ${FRIENDS_MAX} then`)
    })
})
