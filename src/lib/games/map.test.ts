import { describe, expect, it } from 'vitest'

import { mapGamesJson, mapSets } from './map'

describe('mapSets — DB의 jsonb를 스코어로(믿지 않고 읽는다)', () => {
    it('숫자 둘이 있는 줄만 읽고, 애드 자리는 1 · 2만 싣는다', () => {
        expect(mapSets([{ t1: 6, t2: 4, t1Ad: 2, t2Ad: 3 }])).toEqual([{ t1: 6, t2: 4, t1Ad: 2 }])
        expect(mapSets([{ t1: '6', t2: 4 }, null, 'x', { t1: 0, t2: 6 }])).toEqual([{ t1: 0, t2: 6 }])
    })

    it('배열이 아니면 예정 게임과 같은 빈 배열', () => {
        expect(mapSets(null)).toEqual([])
        expect(mapSets({ t1: 6, t2: 4 })).toEqual([])
    })
})

describe('mapGamesJson — get_user_games의 jsonb', () => {
    const raw = {
        id: 'g1', createdBy: 'u1', matchType: 'mixed_doubles', playedAt: '2026-12-24', playedTime: '19:30:00',
        durationMinutes: 120, surface: '', courtName: '올림픽공원', sets: [{ t1: 6, t2: 3 }], locked: true, createdAt: '2026-12-24T10:00:00Z',
        players: [
            { team: 2, slot: 2, name: '비회원', ntrp: '3.5', gender: 'female', hand: 'both' },
            { team: 1, slot: 1, userId: 'u1', name: '닉(홍*동)', ntrp: null, deleted: false },
            { team: 2, slot: 1, user_id: 'u3', name: '탈퇴한 회원', deleted: true },
            { team: 1, slot: 2, userId: '', name: '손님' },
        ],
    }

    it('선수를 자리 순서(팀 → 슬롯)로 세우고 빈 값은 싣지 않는다', () => {
        const [game] = mapGamesJson([raw])
        expect(game.players.map((p) => `${p.team}${p.slot}`)).toEqual(['11', '12', '21', '22'])
        expect(game.players[0]).toEqual({ team: 1, slot: 1, userId: 'u1', name: '닉(홍*동)', hand: undefined, ntrp: undefined, gender: undefined, deleted: undefined })
        // 빈 글자 id는 비회원이다 · snake_case 열 이름도 읽는다 · 모르는 주력손은 버린다
        expect(game.players[1].userId).toBeUndefined()
        expect(game.players[2]).toMatchObject({ userId: 'u3', deleted: true })
        expect(game.players[3]).toMatchObject({ ntrp: 3.5, gender: 'female', hand: undefined })
    })

    it('시각은 분까지 · 빈 표면은 없음 · 잠금은 true일 때만', () => {
        const [game] = mapGamesJson([raw])
        expect(game.playedTime).toBe('19:30')
        expect(game.surface).toBeUndefined()
        expect(game.matchId).toBeUndefined()
        expect(game.locked).toBe(true)
        expect(mapGamesJson([{ ...raw, locked: 'true', players: null }])[0]).toMatchObject({ locked: false, players: [] })
    })

    it('배열이 아니면 빈 목록', () => {
        expect(mapGamesJson(null)).toEqual([])
    })
})
