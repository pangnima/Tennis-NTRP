import { describe, expect, it } from 'vitest'

import { EXAMPLE_STAT_CARDS, pickExampleCards, seedOf } from './pick'

const dayOf = (d: number) => seedOf(`user-1|2026-12-${String(d).padStart(2, '0')}`)

describe('pickExampleCards', () => {
    it('같은 시드 = 같은 조합', () => {
        expect(pickExampleCards(dayOf(10))).toEqual(pickExampleCards(dayOf(10)))
    })

    it('5장을 뽑고, 뽑힌 것과 남은 것을 합치면 풀 전체(화면 순서)', () => {
        const { shown, rest } = pickExampleCards(dayOf(10))
        expect(shown).toHaveLength(5)
        expect(rest).toHaveLength(EXAMPLE_STAT_CARDS.length - 5)
        const order = EXAMPLE_STAT_CARDS.map((c) => c.key)
        expect([...shown, ...rest].map((c) => c.key).sort()).toEqual([...order].sort())
        const idx = shown.map((c) => order.indexOf(c.key))
        expect(idx).toEqual([...idx].sort((a, b) => a - b))
    })

    it('30일 내내 — 그래프 카드가 하나 이상 들고, 모바일의 한 장은 뽑힌 카드다', () => {
        const leads = new Set<string>()
        const combos = new Set<string>()
        for (let d = 1; d <= 30; d++) {
            const { shown, lead } = pickExampleCards(dayOf(d))
            expect(shown.some((c) => c.wide)).toBe(true)
            expect(shown.map((c) => c.key)).toContain(lead.key)
            leads.add(lead.key)
            combos.add(shown.map((c) => c.key).join(','))
        }
        // 날이 바뀌면 조합도, 모바일의 한 장도 바뀐다
        expect(combos.size).toBeGreaterThan(3)
        expect(leads.size).toBeGreaterThan(3)
    })
})
