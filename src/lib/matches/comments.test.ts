import { describe, expect, it } from 'vitest'

import { COMMENT_MAX, commentsClosed, SYSTEM_COMMENT_EVENTS, systemCommentText, systemCommentVisual, validateComment } from '@/lib/matches/comments'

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
        expect(systemCommentText('payment_unpaid', { name: '여자03' })).toBe('여자03님 정산 완료 취소')
    })
    it('비회원 이름이 이미 「님」으로 끝나면 한 번만 붙인다(`withHonorific`, 12-16)', () => {
        expect(systemCommentText('payment_paid', { name: '김코치님' })).toBe('김코치님 정산 완료')
        expect(systemCommentText('payment_unpaid', { name: '김코치님' })).toBe('김코치님 정산 완료 취소')
    })
    it('모르는 사건과 이름 없는 사건은 빈 글이다', () => {
        expect(systemCommentText('something_new', {})).toBe('')
        expect(systemCommentText('payment_paid', {})).toBe('')
    })
})

describe('systemCommentVisual', () => {
    it('말하는 사건은 전부 글과 그림이 있다', () => {
        for (const event of SYSTEM_COMMENT_EVENTS) {
            expect(systemCommentText(event, { actorName: '남자10', name: '여자03', amount: 10000 }), event).not.toBe('')
            expect(systemCommentVisual(event), event).not.toBeNull()
        }
    })
    it('정산 완료와 정산 완료 취소는 아이콘도 톤도 다르다', () => {
        const paid = systemCommentVisual('payment_paid')
        const unpaid = systemCommentVisual('payment_unpaid')
        expect(paid?.icon).not.toBe(unpaid?.icon)
        expect(paid?.tone).toBe('done')
        expect(unpaid?.tone).toBe('attention')
    })
    it('모르는 사건(옛 「환불」 포함)은 그림이 없다 — 줄을 그리지 않는다', () => {
        expect(systemCommentVisual('something_new')).toBeNull()
        expect(systemCommentVisual('payment_refunded')).toBeNull()
        expect(systemCommentVisual(undefined)).toBeNull()
    })
})
