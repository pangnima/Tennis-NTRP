import { describe, expect, it } from 'vitest'

import type { Game } from '@/types'

import { gameMemberIds, labelGamePlayers } from './labels'

const game = (over: Partial<Game> = {}): Game => ({
    id: 'g1', createdBy: 'u1', matchType: 'mens_doubles', playedAt: '2026-12-15', sets: [{ t1: 6, t2: 4 }], locked: false, createdAt: '',
    players: [
        { team: 1, slot: 1, userId: 'u1', name: '김철수' },
        { team: 1, slot: 2, name: '손님' },
        { team: 2, slot: 1, userId: 'u2', name: '이영희', deleted: true },
        { team: 2, slot: 2, userId: 'u3', name: '박민수' },
    ],
    ...over,
} as Game)

describe('labelGamePlayers', () => {
    const labels = new Map([['u1', '철수짱(김*수)'], ['u2', '탈퇴한 회원'], ['u9', '고친이(최*호)']])

    it('회원은 라벨, 비회원은 그대로, 탈퇴·모르는 회원은 스냅샷을 가린다', () => {
        const [g] = labelGamePlayers([game()], labels)
        expect(g.players.map((p) => p.name)).toEqual(['철수짱(김*수)', '손님', '이*희', '박*수'])
    })

    it('탈퇴한 회원의 좌석에는 탈퇴 표시가 붙는다(보드의 배지)', () => {
        const [g] = labelGamePlayers([game()], labels)
        expect(g.players.map((p) => p.deleted ?? false)).toEqual([false, false, true, false])
    })

    it('고친 사람도 라벨로', () => {
        const [g] = labelGamePlayers([game({ updatedBy: 'u9', updatedByName: '최민호' })], labels)
        expect(g.updatedByName).toBe('고친이(최*호)')
    })

    it('실명이 남지 않는다', () => {
        const json = JSON.stringify(labelGamePlayers([game({ updatedBy: 'u8', updatedByName: '최민호' })], labels))
        for (const real of ['김철수', '이영희', '박민수', '최민호']) expect(json).not.toContain(real)
    })

    it('id 모으기', () => {
        expect(gameMemberIds([game({ updatedBy: 'u9' })]).sort()).toEqual(['u1', 'u2', 'u3', 'u9'])
    })
})
