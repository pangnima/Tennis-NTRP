import { describe, expect, it } from 'vitest'
import { gameChipClass, resolveResultBadge } from './result-badge'

describe('resolveResultBadge — 게임 1개 = 세트 1개', () => {
    it('게임이 없으면 미확정', () => {
        expect(resolveResultBadge([]).label).toBe('미확정')
    })

    it('게임 1개는 승/패/무', () => {
        expect(resolveResultBadge([{ me: 6, opp: 4 }]).label).toBe('승')
        expect(resolveResultBadge([{ me: 4, opp: 6 }]).label).toBe('패')
        expect(resolveResultBadge([{ me: 6, opp: 6 }]).label).toBe('무')
    })


    it('색 바: 승/패/무·미확정이 서로 다르다', () => {
        const win = resolveResultBadge([{ me: 6, opp: 4 }]).barClass
        const loss = resolveResultBadge([{ me: 4, opp: 6 }]).barClass
        const draw = resolveResultBadge([{ me: 6, opp: 6 }]).barClass
        const pending = resolveResultBadge([]).barClass
        expect(new Set([win, loss, draw, pending]).size).toBe(4)
    })
})

describe('gameChipClass — 패와 무를 뭉개지 않는다', () => {
    it('승/패/무가 서로 다른 클래스', () => {
        const win = gameChipClass({ me: 6, opp: 4 })
        const loss = gameChipClass({ me: 4, opp: 6 })
        const draw = gameChipClass({ me: 6, opp: 6 })
        expect(new Set([win, loss, draw]).size).toBe(3)
        expect(win).toContain('win')
        expect(loss).toContain('loss')
    })
})
