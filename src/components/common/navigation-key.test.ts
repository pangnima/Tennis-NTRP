import { describe, expect, it } from 'vitest'

import { navigationKey, samePageKeyAt } from '@/components/common/navigation-key'

const ORIGIN = 'https://ntrp.me'

describe('navigationKey — 탈출구가 견주는 주소', () => {
    it('상대·절대 주소를 같은 「경로 + 검색어」로', () => {
        expect(navigationKey('/matches?tab=mine', ORIGIN)).toBe('/matches?tab=mine')
        expect(navigationKey('https://ntrp.me/matches?tab=mine', ORIGIN)).toBe('/matches?tab=mine')
    })

    it('해시는 버린다 — 같은 화면 안의 절 이동은 이동이 아니다', () => {
        expect(navigationKey('/guide#faq', ORIGIN)).toBe('/guide')
    })

    it('다른 출처는 지켜보지 않는다(null)', () => {
        expect(navigationKey('https://example.com/x', ORIGIN)).toBeNull()
        expect(navigationKey('mailto:a@b.c', ORIGIN)).toBeNull()
    })
})

describe('samePageKeyAt — 다시 누름 비교', () => {
    it('같은 출처는 경로 + 검색어, 다른 출처는 전체 주소', () => {
        expect(samePageKeyAt('/home', ORIGIN)).toBe('/home')
        expect(samePageKeyAt('https://example.com/x?y=1', ORIGIN)).toBe('https://example.com/x?y=1')
    })
})
