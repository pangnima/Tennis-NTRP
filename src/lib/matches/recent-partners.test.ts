import { describe, expect, it } from 'vitest'

import { aggregateRecentPartners, type PartnerGame } from './recent-partners'

const ME = 'me'
const member = (userId: string, name = userId) => ({ userId, name })
const game = (playedAt: string, ...others: PartnerGame['players']): PartnerGame => ({ playedAt, players: [member(ME, '나'), ...others] })

describe('aggregateRecentPartners — 최근 함께 친 사람', () => {
    it('마지막으로 함께 친 날이 최근인 사람이 먼저다', () => {
        const list = aggregateRecentPartners([game('2026-12-01', member('a')), game('2026-12-20', member('b')), game('2026-12-10', member('c'))], ME)
        expect(list.map((p) => p.userId)).toEqual(['b', 'c', 'a'])
    })

    it('같은 날이면 함께 친 게임이 많은 사람, 그것도 같으면 이름 가나다', () => {
        const list = aggregateRecentPartners([
            game('2026-12-20', member('x', '하늘'), member('y', '가람')),
            game('2026-12-20', member('z', '나루')),
            game('2026-12-05', member('z', '나루')),
        ], ME)
        expect(list.map((p) => [p.name, p.games])).toEqual([['나루', 2], ['가람', 1], ['하늘', 1]])
    })

    it('파트너든 상대든 같은 게임에 있었으면 한 게임으로 센다', () => {
        const [a] = aggregateRecentPartners([game('2026-12-20', member('a'), member('b'), member('c')), game('2026-12-21', member('a'))], ME)
        expect(a).toEqual({ userId: 'a', name: 'a', games: 2, lastPlayedAt: '2026-12-21' })
    })

    it('비회원과 탈퇴한 회원은 뺀다 — 초대할 수 없다', () => {
        const list = aggregateRecentPartners([
            game('2026-12-20', { name: '김코치' }, { userId: null, name: '박손님' }, { userId: 'gone', name: '탈퇴한 회원', deleted: true }, member('a')),
        ], ME)
        expect(list.map((p) => p.userId)).toEqual(['a'])
    })

    it('나 자신과 내가 뛰지 않은 게임은 세지 않는다', () => {
        const list = aggregateRecentPartners([{ playedAt: '2026-12-20', players: [member('a'), member('b')] }, game('2026-12-19', member('c'))], ME)
        expect(list.map((p) => p.userId)).toEqual(['c'])
    })

    it('상위 limit명만 — 기본 8', () => {
        const games = Array.from({ length: 12 }, (_, i) => game(`2026-12-${String(i + 1).padStart(2, '0')}`, member(`u${i}`)))
        expect(aggregateRecentPartners(games, ME)).toHaveLength(8)
        expect(aggregateRecentPartners(games, ME, 3).map((p) => p.userId)).toEqual(['u11', 'u10', 'u9'])
        expect(aggregateRecentPartners(games, ME, 0)).toEqual([])
    })
})
