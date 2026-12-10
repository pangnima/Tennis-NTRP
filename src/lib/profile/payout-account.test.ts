import { describe, expect, it } from 'vitest'

import { formatPayoutCopy, formatPayoutHint, maskHolder, normalizeAccountNumber, validatePayoutAccount } from '@/lib/profile/payout-account'

const ok = { bank: '카카오뱅크', accountNumber: '3333-01-1234567', holder: '홍길동' }

describe('validatePayoutAccount', () => {
    it('은행·숫자 7~16자리·예금주가 있으면 통과한다', () => {
        expect(validatePayoutAccount(ok)).toBeNull()
        expect(validatePayoutAccount({ ...ok, accountNumber: '1000 2222 3333' })).toBeNull()
    })
    it('은행이 없거나 번호가 짧거나 글자가 섞이면 거절한다', () => {
        expect(validatePayoutAccount({ ...ok, bank: '' })).not.toBeNull()
        expect(validatePayoutAccount({ ...ok, accountNumber: '12345' })).not.toBeNull()
        expect(validatePayoutAccount({ ...ok, accountNumber: '1234-abcd-5678' })).not.toBeNull()
        expect(validatePayoutAccount({ ...ok, accountNumber: '1'.repeat(17) })).not.toBeNull()
        expect(validatePayoutAccount({ ...ok, holder: '  ' })).not.toBeNull()
    })
})

describe('가리기와 복사 글', () => {
    it('숫자만 남긴다', () => {
        expect(normalizeAccountNumber('3333-01 1234567')).toBe('3333011234567')
    })
    it('예금주는 가운데를 가린다', () => {
        expect(maskHolder('홍길동')).toBe('홍*동')
        expect(maskHolder('남궁민수')).toBe('남**수')
        expect(maskHolder('홍길')).toBe('홍*')
        expect(maskHolder('홍')).toBe('홍')
    })
    it('가린 한 줄과 복사 글', () => {
        expect(formatPayoutHint({ bank: '카카오뱅크', holder: '홍길동', last4: '4567' })).toBe('카카오뱅크 · 홍*동 · ****4567')
        expect(formatPayoutCopy({ ...ok, accountNumber: '3333011234567' }, '10,000원')).toBe('카카오뱅크 3333011234567 홍길동 10,000원')
        expect(formatPayoutCopy({ ...ok, accountNumber: '3333011234567' })).toBe('카카오뱅크 3333011234567 홍길동')
    })
})
