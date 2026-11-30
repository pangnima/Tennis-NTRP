import { describe, it, expect } from 'vitest'
import { throttleSubject, UNKNOWN_SUBJECT } from './client-ip'

const headersOf = (h: Record<string, string>) => (name: string) => h[name] ?? null

describe('throttleSubject', () => {
    it('x-real-ip가 먼저', () => {
        expect(throttleSubject(headersOf({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '198.51.100.1' }))).toBe('ip:203.0.113.9')
    })

    it('x-forwarded-for는 첫 홉만', () => {
        expect(throttleSubject(headersOf({ 'x-forwarded-for': ' 198.51.100.1 , 10.0.0.1' }))).toBe('ip:198.51.100.1')
    })

    it('IPv6', () => {
        expect(throttleSubject(headersOf({ 'x-real-ip': '2001:db8::1' }))).toBe('ip:2001:db8::1')
    })

    it('모양이 IP가 아니면 다음 후보로', () => {
        expect(throttleSubject(headersOf({ 'x-real-ip': 'evil; drop', 'x-forwarded-for': '198.51.100.7' }))).toBe('ip:198.51.100.7')
    })

    it.each<[string, Record<string, string>]>([
        ['헤더 없음', {}],
        ['쓰레기 값', { 'x-real-ip': 'hello world' }],
        ['너무 긴 값', { 'x-real-ip': '1'.repeat(60) }],
        ['빈 값', { 'x-real-ip': '', 'x-forwarded-for': '' }],
    ])('%s → unknown', (_why, h) => {
        expect(throttleSubject(headersOf(h))).toBe(UNKNOWN_SUBJECT)
    })
})
