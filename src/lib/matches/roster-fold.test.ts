import { describe, expect, it } from 'vitest'

import { foldedRosterIndexes, ROSTER_FOLD_HEAD, ROSTER_FOLD_MIN, type RosterFoldRow } from '@/lib/matches/roster-fold'

const rows = (n: number, patch: Record<number, Partial<RosterFoldRow>> = {}): RosterFoldRow[] =>
    Array.from({ length: n }, (_, i) => ({ isMe: false, due: false, ...patch[i] }))

describe('foldedRosterIndexes', () => {
    it('기준 인원 이하면 접지 않는다', () => {
        expect(foldedRosterIndexes(rows(ROSTER_FOLD_MIN))).toEqual([])
    })
    it('기준을 넘으면 앞의 열 명 뒤를 숨긴다', () => {
        const hidden = foldedRosterIndexes(rows(30))
        expect(hidden).toHaveLength(30 - ROSTER_FOLD_HEAD)
        expect(hidden[0]).toBe(ROSTER_FOLD_HEAD)
    })
    it('내 줄과 미정산 줄은 숨기지 않는다', () => {
        const hidden = foldedRosterIndexes(rows(30, { 20: { isMe: true }, 25: { due: true } }))
        expect(hidden).not.toContain(20)
        expect(hidden).not.toContain(25)
        expect(hidden).toHaveLength(18)
    })
    it('숨길 줄이 하나뿐이면 접지 않는다', () => {
        const patch = Object.fromEntries(Array.from({ length: 2 }, (_, i) => [ROSTER_FOLD_HEAD + i, { due: true }]))
        expect(foldedRosterIndexes(rows(13, patch))).toEqual([])
    })
})
