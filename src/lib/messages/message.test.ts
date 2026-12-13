import { describe, expect, it } from 'vitest'

import { MESSAGE_MAX, messageDraft, messageHref, validateMessage } from './message'

describe('쪽지', () => {
    it('1~1,000자', () => {
        expect(validateMessage('안녕하세요')).toBeNull()
        expect(validateMessage('   ')).not.toBeNull()
        expect(validateMessage('a'.repeat(MESSAGE_MAX))).toBeNull()
        expect(validateMessage('a'.repeat(MESSAGE_MAX + 1))).not.toBeNull()
    })

    it('주소 — 글·매칭에서 넘어오면 맥락을 싣는다', () => {
        expect(messageHref('u1')).toBe('/messages/u1')
        expect(messageHref('u1', { postId: 'p1' })).toBe('/messages/u1?post=p1')
        expect(messageHref('u1', { matchId: 'm1' })).toBe('/messages/u1?match=m1')
    })

    it('초안 — 비밀글·비공개 매칭이면 비밀번호를 묻는 말, 아니면 인사 한 줄, 맥락이 없으면 빈 칸', () => {
        expect(messageDraft({})).toBe('')
        expect(messageDraft({ postTitle: '토요일 대타' })).toContain('「토요일 대타」 글')
        expect(messageDraft({ postTitle: '토요일 대타', postSecret: true })).toContain('비밀번호')
        expect(messageDraft({ matchTitle: '주말 복식', matchPrivate: true })).toContain('비밀번호')
        expect(messageDraft({ matchTitle: '주말 복식' })).not.toContain('비밀번호')
    })
})
