import { describe, expect, it } from 'vitest'

import { isSafeNext } from '@/lib/auth/safe-next'

import { buildBracket } from './build'
import { BRACKET_IMPORT_FROM, BRACKET_IMPORT_PATH, HANDOFF_TTL_MS, handoffBlockers, packHandoff, readHandoff } from './handoff'
import { EMPTY_SETUP, type BracketPlayer, type BracketSetup } from './types'

const roster = (count: number, over: (i: number) => Partial<BracketPlayer> = () => ({})): BracketPlayer[] =>
    Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `선수${i + 1}`, side: 0, ...over(i) }))
const setup = (over: Partial<BracketSetup>): BracketSetup => ({ ...EMPTY_SETUP, ...over })
const NOW = 1_800_000_000_000

describe('건네는 꾸러미 — 대진표를 매칭 만들기로', () => {
    const original = setup({ mode: 'ntrp', event: 'mixed_doubles', title: '12월 정기모임', players: roster(8, (i) => ({ gender: i % 2 ? 'female' : 'male', ntrp: 2.5 + (i % 3) * 0.5 })) })
    const result = buildBracket(original)
    const packed = packHandoff(original, result, NOW)

    it('왕복하면 같은 명단 · 같은 대진이다', () => {
        const back = readHandoff(packed, NOW + 1000)
        expect(back?.setup).toEqual(original)
        expect(back?.result.rounds).toEqual(result.rounds)
        expect(result.rounds.length).toBeGreaterThan(0)
    })

    it('30분이 지나면 읽지 않는다 — 29분 59초는 읽고 30분은 버린다', () => {
        expect(readHandoff(packed, NOW + HANDOFF_TTL_MS - 1000)).not.toBeNull()
        expect(readHandoff(packed, NOW + HANDOFF_TTL_MS)).toBeNull()
        expect(readHandoff(packed, NOW + HANDOFF_TTL_MS * 10)).toBeNull()
        expect(HANDOFF_TTL_MS).toBe(30 * 60 * 1000)
    })

    it('시계보다 앞선 시각은 손댄 값으로 본다', () => {
        expect(readHandoff(packed, NOW - 1)).toBeNull()
    })

    it('없음 · 손상된 JSON · 모르는 판 · 어긋난 모양은 null', () => {
        const fresh = JSON.parse(packed) as { v: number; at: number; code: string }
        for (const text of [
            null, '', '{', 'null', '[]', '"b1.abc"', '{"v":1}',
            JSON.stringify({ ...fresh, v: 2 }),
            JSON.stringify({ ...fresh, at: String(fresh.at) }),
            JSON.stringify({ ...fresh, at: null }),
            JSON.stringify({ ...fresh, code: 42 }),
        ]) {
            expect(readHandoff(text, NOW + 1000), String(text)).toBeNull()
        }
    })

    it('손상된 대진표 글자는 null — 잘린 것 · 구조가 틀린 것 · 너무 긴 것', () => {
        const fresh = JSON.parse(packed) as { v: number; at: number; code: string }
        for (const code of [fresh.code.slice(0, -9), 'b1.!!!', 'b9.abc', `b1.${'A'.repeat(7000)}`, '']) {
            expect(readHandoff(JSON.stringify({ ...fresh, code }), NOW + 1000), code.slice(0, 20)).toBeNull()
        }
    })
})

describe('넘길 수 없는 까닭 — 고칠 수 있는 작성기에서 먼저 말한다', () => {
    const built = (players: BracketPlayer[]) => {
        const s = setup({ players })
        return [s, buildBracket(s)] as const
    }

    it('이름이 다 있고 서로 다르면 넘긴다', () => {
        expect(handoffBlockers(...built(roster(8)))).toEqual([])
    })

    it('대진표가 없으면 넘기지 않는다', () => {
        expect(handoffBlockers(setup({ players: roster(8) }), { rounds: [] })).toEqual(['대진표를 먼저 만들어 주세요.'])
    })

    it('빈 이름 — 빈칸만 있는 이름도 빈 이름이다', () => {
        const lines = handoffBlockers(...built(roster(8, (i) => (i === 2 ? { name: '   ' } : i === 5 ? { name: '' } : {}))))
        expect(lines).toHaveLength(1)
        expect(lines[0]).toContain('2명')
    })

    it('같은 이름 — 앞뒤 빈칸을 다듬은 뒤에 견준다', () => {
        const lines = handoffBlockers(...built(roster(8, (i) => (i === 1 ? { name: ' 선수1 ' } : {}))))
        expect(lines).toHaveLength(1)
        expect(lines[0]).toContain('「선수1」')
    })
})

describe('가져오기 주소 — 로그인 화면의 `next`로 왕복한다', () => {
    it('내부 경로로 통과한다', () => {
        expect(BRACKET_IMPORT_PATH).toBe(`/matches/new?from=${BRACKET_IMPORT_FROM}`)
        expect(isSafeNext(BRACKET_IMPORT_PATH)).toBe(true)
        // 프록시가 로그인 화면으로 보낼 때 싣는 모양 — 풀면 같은 글자다
        expect(new URLSearchParams(`next=${encodeURIComponent(BRACKET_IMPORT_PATH)}`).get('next')).toBe(BRACKET_IMPORT_PATH)
    })

    it('가져오기 주소를 흉내 낸 바깥 주소는 거절한다', () => {
        for (const next of [
            'https://evil.com/matches/new?from=bracket', '//evil.com/matches/new?from=bracket', '/\\evil.com/matches/new?from=bracket',
            '/\t/evil.com/matches/new?from=bracket', 'matches/new?from=bracket', 'javascript:location="/matches/new?from=bracket"',
        ]) {
            expect(isSafeNext(next), JSON.stringify(next)).toBe(false)
        }
    })
})
