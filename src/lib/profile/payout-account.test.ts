import { describe, expect, it } from 'vitest'

import {
    formatPayoutCopy, formatPayoutHint, maskHolder, normalizeAccountNumber, payLinkLabel, payProviderOf, validatePayLink, validatePayoutAccount,
} from '@/lib/profile/payout-account'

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

describe('validatePayLink — 송금 링크(0140)', () => {
    it('빈 값은 「없음」', () => {
        expect(validatePayLink('')).toEqual({ ok: true, value: null, provider: null })
        expect(validatePayLink('   ')).toEqual({ ok: true, value: null, provider: null })
    })
    it('토스 · 카카오페이의 https 받기 링크만 통과한다(앞뒤 공백은 뗀다)', () => {
        expect(validatePayLink('  https://toss.me/tennis  ')).toEqual({ ok: true, value: 'https://toss.me/tennis', provider: 'toss' })
        expect(validatePayLink('https://toss.me/tennis/12000')).toMatchObject({ ok: true, provider: 'toss' })
        expect(validatePayLink('https://qr.kakaopay.com/FabcDEF12')).toMatchObject({ ok: true, provider: 'kakaopay' })
    })
    it.each([
        'http://toss.me/a', 'toss.me/a', 'https://toss.me', 'https://toss.me/', 'https://TOSS.me/a',
        'https://toss.me.evil.com/a', 'https://evil.com/https://toss.me/a', 'https://toss.me@evil.com/a', 'https://user:pw@toss.me/a',
        'https://toss.me:8443/a', 'https://toss.me/a b', 'https://toss.me/a\nb', 'javascript:alert(1)', 'data:text/html,x',
        'https://kakaopay.com/a', 'https://supertoss.page.link/a', `https://toss.me/${'a'.repeat(200)}`,
    ])('거절: %s', (raw) => {
        expect(validatePayLink(raw).ok).toBe(false)
    })
    it('버튼 이름 · 서비스 판정', () => {
        expect(payLinkLabel('toss')).toBe('토스로 보내기')
        expect(payLinkLabel('kakaopay')).toBe('카카오페이로 보내기')
        expect(payProviderOf('toss')).toBe('toss')
        expect(payProviderOf('paypal')).toBeNull()
        expect(payProviderOf(null)).toBeNull()
    })
})
