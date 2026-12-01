import { describe, expect, it } from 'vitest'

import { isSafeNext } from '@/lib/auth/safe-next'

describe('isSafeNext', () => {
    it('내부 경로는 받는다', () => {
        for (const next of ['/home', '/matches/join/abc123XYZ', '/invite/abc?x=1', '/matches?tab=mine#top', '/profile/settings?q=한글']) {
            expect(isSafeNext(next), next).toBe(true)
        }
    })

    it('비었거나 내부 경로가 아니면 거절한다', () => {
        for (const next of [null, undefined, '', 'home', 'https://evil.com', '//evil.com', 'javascript:alert(1)']) {
            expect(isSafeNext(next), String(next)).toBe(false)
        }
    })

    it('역슬래시·탭·개행으로 다른 사이트가 되는 값을 거절한다', () => {
        for (const next of ['/\\evil.com', '/\\/evil.com', '/\t/evil.com', '/\n/evil.com', '/\r/evil.com', '/home\\x']) {
            expect(isSafeNext(next), JSON.stringify(next)).toBe(false)
        }
    })
})
