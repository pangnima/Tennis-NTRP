import { describe, expect, it } from 'vitest'

import { NTRP_EXAMPLE_STRONG, NTRP_EXAMPLE_WEAK, ntrpExampleSentence } from '@/lib/guide/ntrp-example'
import { getTier } from '@/lib/rating/tier'

describe('NTRP 예시', () => {
    it('강한 상대를 이기면 약한 상대를 이길 때보다 많이 오른다', () => {
        expect(NTRP_EXAMPLE_STRONG.pointDelta).toBeGreaterThan(NTRP_EXAMPLE_WEAK.pointDelta)
        expect(NTRP_EXAMPLE_WEAK.pointDelta).toBeGreaterThan(0)
    })

    it('예시는 계급을 넘지 않는다(점수로 말할 수 있다)', () => {
        for (const e of [NTRP_EXAMPLE_STRONG, NTRP_EXAMPLE_WEAK]) expect(getTier(e.after)).toBe(getTier(e.before))
    })

    it('문장은 계산한 점수를 싣는다', () => {
        expect(ntrpExampleSentence()).toContain(`${NTRP_EXAMPLE_STRONG.pointDelta}P`)
        expect(ntrpExampleSentence()).toContain(`${NTRP_EXAMPLE_WEAK.pointDelta}P`)
    })
})
