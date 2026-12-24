import { describe, expect, it } from 'vitest'

import { lastDefinition } from '@/lib/design/testing/repo-files'
import { makeRequestKey, REQUEST_KEY_MAX, REQUEST_KEY_MIN, requestKeyFor } from './request-key'

describe('요청 키 — 같은 내용의 재시도는 같은 키', () => {
    it('처음이면 새 키, 내용이 같으면 그 키 그대로, 고치면 새 키', () => {
        let n = 0
        const make = () => `key-${++n}-padding`
        const first = requestKeyFor(null, '{"a":1}', make)
        expect(first.key).toBe('key-1-padding')
        expect(requestKeyFor(first, '{"a":1}', make)).toBe(first)
        const edited = requestKeyFor(first, '{"a":2}', make)
        expect(edited.key).toBe('key-2-padding')
        // 고쳤다가 되돌려도 직전 제출과 다르면 새 키다(그 사이의 저장은 이미 다른 기록이다)
        expect(requestKeyFor(edited, '{"a":1}', make).key).toBe('key-3-padding')
    })
    it('만든 키는 DB의 길이 제한 안이고 겹치지 않는다', () => {
        const keys = new Set(Array.from({ length: 50 }, () => makeRequestKey()))
        expect(keys.size).toBe(50)
        for (const k of keys) {
            expect(k.length).toBeGreaterThanOrEqual(REQUEST_KEY_MIN)
            expect(k.length).toBeLessThanOrEqual(REQUEST_KEY_MAX)
        }
    })
    it('길이 제한은 record_game_once의 거울이다', () => {
        expect(lastDefinition('record_game_once').sql).toContain(`not between ${REQUEST_KEY_MIN} and ${REQUEST_KEY_MAX}`)
    })
})
