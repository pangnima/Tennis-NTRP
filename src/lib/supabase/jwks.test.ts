import { describe, expect, it } from 'vitest'

import { parseJwks } from './jwks'

/** 공개 키 모양의 견본 — 실제 키가 아니다 */
const key = (kid: string) => ({ kty: 'EC', crv: 'P-256', alg: 'ES256', use: 'sig', key_ops: ['verify'], kid, x: 'sample-x', y: 'sample-y' })

describe('SUPABASE_JWKS 읽기 — 틀리면 조용히 지금처럼(조회)', () => {
    it('키 묶음 JSON을 그대로 읽는다', () => {
        const jwks = parseJwks(JSON.stringify({ keys: [key('a'), key('b')] }))
        expect(jwks?.keys.map((k) => k.kid)).toEqual(['a', 'b'])
    })

    it('값이 없거나 비었으면 undefined — getClaims가 Auth 서버에서 받아 온다', () => {
        expect(parseJwks(undefined)).toBeUndefined()
        expect(parseJwks('')).toBeUndefined()
        expect(parseJwks('   ')).toBeUndefined()
    })

    it('JSON이 아니거나 모양이 틀리면 undefined(앱을 죽이지 않는다)', () => {
        expect(parseJwks('{keys:')).toBeUndefined()
        expect(parseJwks('"text"')).toBeUndefined()
        expect(parseJwks('null')).toBeUndefined()
        expect(parseJwks(JSON.stringify({ keys: 'nope' }))).toBeUndefined()
        expect(parseJwks(JSON.stringify({ keys: [] }))).toBeUndefined()
    })

    it('kid·kty가 없는 항목은 버린다 — 토큰의 kid로 찾을 수 없는 키다', () => {
        const jwks = parseJwks(JSON.stringify({ keys: [{ kty: 'EC' }, { kid: 'no-kty' }, null, 'x', key('ok')] }))
        expect(jwks?.keys.map((k) => k.kid)).toEqual(['ok'])
        expect(parseJwks(JSON.stringify({ keys: [{ kty: 'EC', kid: '' }] }))).toBeUndefined()
    })
})
