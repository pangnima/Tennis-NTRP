import { describe, expect, it } from 'vitest'

import { COMMENT_MAX, commentsClosed, systemCommentText, validateComment } from '@/lib/matches/comments'

describe('validateComment', () => {
    it('빈 글과 공백만 있는 글은 거절한다', () => {
        expect(validateComment('')).not.toBeNull()
        expect(validateComment('   \n ')).not.toBeNull()
    })
    it('500자까지 받는다 — 앞뒤 공백은 세지 않는다', () => {
        expect(validateComment(` ${'가'.repeat(COMMENT_MAX)} `)).toBeNull()
        expect(validateComment('가'.repeat(COMMENT_MAX + 1))).not.toBeNull()
    })
})

describe('commentsClosed', () => {
    const match = { playedAt: '2026-11-01', playedTime: '10:00', durationMinutes: 120 }
    it('매칭 종료 30일 뒤에 닫힌다', () => {
        expect(commentsClosed(match, new Date('2026-12-01T11:59:00+09:00'))).toBe(false)
        expect(commentsClosed(match, new Date('2026-12-01T12:01:00+09:00'))).toBe(true)
    })
})

describe('systemCommentText', () => {
    it('정산 사건을 한 줄로 말한다', () => {
        expect(systemCommentText('settlement_started', { actorName: '남자10', amount: 10000 })).toBe('남자10님이 정산을 시작했습니다 · 1인당 10,000원')
        expect(systemCommentText('payment_paid', { name: '여자03' })).toBe('여자03님 정산 완료')
        expect(systemCommentText('payment_refunded', { name: '여자03' })).toBe('여자03님 환불 완료')
        expect(systemCommentText('payment_unpaid', { name: '여자03' })).toBe('여자03님 정산 완료 취소')
    })
    it('모르는 사건과 이름 없는 사건은 빈 글이다', () => {
        expect(systemCommentText('something_new', {})).toBe('')
        expect(systemCommentText('payment_paid', {})).toBe('')
    })
})
