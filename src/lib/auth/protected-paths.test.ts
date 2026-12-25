import { describe, expect, it } from 'vitest'

import { isProtectedPath, PROTECTED_PREFIXES } from './protected-paths'

describe('로그인해야 여는 화면(미들웨어 · robots 한 벌)', () => {
    it('로그인 뒤 화면은 막는다', () => {
        for (const p of ['/home', '/matches', '/matches/abc', '/games', '/record', '/ranking', '/profile/u1', '/me/notifications', '/community/1', '/messages', '/admin/courts', '/onboarding/profile', '/clubs', '/clubs/new', '/clubs/abc', '/friends/join/tok']) {
            expect(isProtectedPath(p), p).toBe(true)
        }
    })

    it('초대 링크 착지와 공개 화면은 열어 둔다', () => {
        for (const p of ['/', '/guide', '/bracket', '/terms', '/privacy', '/login', '/signup', '/find-id', '/forgot-password', '/reset-password', '/invite/tok', '/matches/join/tok', '/clubs/join/tok']) {
            expect(isProtectedPath(p), p).toBe(false)
        }
    })

    it('robots가 막는 목록에 12-16에 빠져 있던 넷이 있다', () => {
        for (const p of ['/games', '/ranking', '/community', '/onboarding']) expect(PROTECTED_PREFIXES).toContain(p)
    })
})
