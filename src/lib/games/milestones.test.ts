import { describe, expect, it } from 'vitest'

import { milestoneText, nextMilestone, rankingGapText } from './milestones'

describe('nextMilestone', () => {
    it('5게임 미만은 랭킹까지', () => {
        expect(nextMilestone(1)).toEqual({ kind: 'ranking', remaining: 4 })
        expect(nextMilestone(4)).toEqual({ kind: 'ranking', remaining: 1 })
    })

    it('5~9게임은 잠정이 사라지기까지', () => {
        expect(nextMilestone(5)).toEqual({ kind: 'provisional', remaining: 5 })
        expect(nextMilestone(9)).toEqual({ kind: 'provisional', remaining: 1 })
    })

    it('10게임부터는 없다', () => {
        expect(nextMilestone(10)).toBeNull()
        expect(nextMilestone(120)).toBeNull()
    })

    it('문구', () => {
        expect(milestoneText({ kind: 'ranking', remaining: 2 })).toBe('랭킹까지 2게임 남았습니다')
        expect(milestoneText({ kind: 'provisional', remaining: 4 })).toBe('4게임 더 기록하면 티어의 「잠정」 표시가 사라집니다')
    })
})

describe('rankingGapText', () => {
    it('모자란 만큼만 말하고, 채웠으면 없다', () => {
        expect(rankingGapText(0)).toBe('5게임 더 기록하면 순위에 오릅니다')
        expect(rankingGapText(3)).toBe('2게임 더 기록하면 순위에 오릅니다')
        expect(rankingGapText(5)).toBeNull()
    })
})
