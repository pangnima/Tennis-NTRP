import { describe, expect, it } from 'vitest'

import type { Game, TennisMatch } from '@/types'

import { groupGamesIntoSessions } from './list'
import { SHARE_BRAND_LINE, SHARE_CARD_ROWS, SHARE_NAME_MAX, SHARE_URL, sessionRatingMove, sessionShareCard, sessionShareRows, sessionShareText, sessionShareTitle } from './share-text'

const ME = 'me'
type Opts = { meTeam?: 1 | 2; matchId?: string; doubles?: boolean }
const game = (id: string, t1: number, t2: number, o: Opts = {}): Game => {
    const meTeam = o.meTeam ?? 1
    return {
        id, createdBy: ME, matchId: o.matchId, matchType: o.doubles ? 'men_doubles' : 'singles', playedAt: '2026-12-19', playedTime: '14:00',
        durationMinutes: 120, courtName: '서남물재생센터', surface: 'hard', sets: [{ t1, t2 }],
        players: [{ team: meTeam, slot: 1, userId: ME, name: '나' }, { team: meTeam === 1 ? 2 : 1, slot: 1, userId: 'other', name: '공격수(김*수)' }],
        locked: false, createdAt: id,
    }
}
const sessionOf = (games: Game[], matches: Map<string, TennisMatch> = new Map()) => groupGamesIntoSessions(games, matches, new Set(), new Map())[0]
/** 이모지로 그려지는 문자 — `no-emoji.test.ts`와 같은 식 */
const EMOJI = /[\p{Emoji_Presentation}\uFE0F]/u

describe('sessionShareRows — 내 관점의 점수와 승패', () => {
    it('팀2에 선 게임은 점수를 뒤집어 읽는다', () => {
        const rows = sessionShareRows(sessionOf([game('g1', 6, 4), game('g2', 6, 3, { meTeam: 2 }), game('g3', 5, 5)]), ME)
        expect(rows.map((r) => [r.no, r.score, r.outcomeLabel])).toEqual([[1, '6:4', '승'], [2, '3:6', '패'], [3, '5:5', '무']])
    })

    it('내가 뛰지 않은 게임은 없다', () => {
        const session = sessionOf([game('g1', 6, 4)])
        expect(sessionShareRows(session, 'stranger')).toEqual([])
    })
})

describe('sessionShareText — 공유 문구 세 줄', () => {
    const session = sessionOf([game('g1', 6, 4, { doubles: true }), game('g2', 3, 6, { doubles: true }), game('g3', 6, 2, { doubles: true }), game('g4', 6, 4, { doubles: true })])

    it('일시 · 코트 · 종목 / 전적과 점수 / 서비스 이름', () => {
        expect(sessionShareText(session, ME)).toBe([
            '12.19 (토) 14:00~16:00 · 서남물재생센터 · 남복',
            '4게임 3승 1패 (6:4 3:6 6:2 6:4)',
            SHARE_BRAND_LINE,
        ].join('\n'))
    })

    it('세는 단위는 「게임」이고 스코어는 콜론이다 — 「경기」 · 「6-4」로 세지 않는다', () => {
        const text = sessionShareText(session, ME)
        expect(text).not.toMatch(/\d경기/)
        expect(text).not.toMatch(/\d-\d/)
    })

    it('이모지 · 남의 이름이 없다', () => {
        const text = sessionShareText(session, ME)
        expect(EMOJI.test(text)).toBe(false)
        expect(text).not.toContain('김*수')
    })

    it('코트를 적지 않은 직접 기록은 그 칸 없이', () => {
        const bare = sessionOf([{ ...game('g1', 6, 4), courtName: undefined, playedTime: undefined, durationMinutes: undefined }])
        expect(sessionShareText(bare, ME).split('\n')[0]).toBe('12.19 (토) · 단식')
    })
})

describe('sessionShareCard — 카드 한 장의 글자', () => {
    it('전적 · 일시 · 코트와 표면 · 게임 줄', () => {
        const card = sessionShareCard(sessionOf([game('g1', 6, 4), game('g2', 4, 6)]), ME)
        expect(card).toMatchObject({ title: '단식 경기', when: '12.19 (토) 14:00~16:00', place: '서남물재생센터 · 하드', typeLabel: '단식', tally: '2게임 1승 1패', more: 0 })
        expect(card.rows.map((r) => r.score)).toEqual(['6:4', '4:6'])
    })

    it('매칭 묶음은 방 제목을, 제목 없는 매칭은 「종목 매칭」을 쓴다', () => {
        const titled = new Map([['m1', { id: 'm1', hostId: ME, title: '토요일 아침 남복', matchType: 'men_doubles', playedAt: '2026-12-19', durationMinutes: 120 } as TennisMatch]])
        expect(sessionShareTitle(sessionOf([game('g1', 6, 4, { matchId: 'm1', doubles: true })], titled))).toBe('토요일 아침 남복')
        expect(sessionShareTitle(sessionOf([game('g1', 6, 4, { matchId: 'm2', doubles: true })]))).toBe('남복 매칭')
    })

    it(`게임 줄은 ${SHARE_CARD_ROWS}개까지 — 넘는 만큼은 「외 N게임」의 N으로`, () => {
        const many = Array.from({ length: 11 }, (_, i) => game(`g${String(i).padStart(2, '0')}`, 6, i % 5))
        const card = sessionShareCard(sessionOf(many), ME)
        expect(card.rows).toHaveLength(SHARE_CARD_ROWS)
        expect(card.more).toBe(3)
        expect(card.tally).toBe('11게임 11승 0패')
    })

    it('긴 방 제목은 말줄임 — 카드 밖으로 넘치지 않는다', () => {
        const long = new Map([['m1', { id: 'm1', hostId: ME, title: '가'.repeat(40), matchType: 'singles', playedAt: '2026-12-19', durationMinutes: 120 } as TennisMatch]])
        const { title } = sessionShareCard(sessionOf([game('g1', 6, 4, { matchId: 'm1' })], long), ME)
        expect(title.length).toBeLessThanOrEqual(22)
        expect(title.endsWith('…')).toBe(true)
    })

    it('카드 글자에 이모지가 없다', () => {
        const card = sessionShareCard(sessionOf([game('g1', 6, 4)]), ME)
        expect(EMOJI.test(JSON.stringify(card))).toBe(false)
    })
})

describe('sessionRatingMove — 이 묶음이 움직인 NTRP', () => {
    const session = sessionOf([game('g1', 6, 4), game('g2', 4, 6)])

    it('묶음의 게임만 더하고, 마지막 게임 뒤의 값을 준다', () => {
        const move = sessionRatingMove(session, [
            { matchId: 'old', ratingAfter: 2.5, delta: 0.1 },
            { matchId: 'g1', ratingAfter: 2.54, delta: 0.04 },
            { matchId: 'g2', ratingAfter: 2.51, delta: -0.03 },
        ])
        expect(move?.after).toBe(2.51)
        expect(move?.delta).toBeCloseTo(0.01)
    })

    it('기록에 이 묶음의 게임이 없으면 null', () => {
        expect(sessionRatingMove(session, [{ matchId: 'old', ratingAfter: 2.5, delta: 0.1 }])).toBeNull()
    })
})

describe('대진의 이름 — [이름 표시]', () => {
    const p = (team: 1 | 2, slot: 1 | 2, name: string, userId?: string) => ({ team, slot, name, userId })
    const doubles = (id: string, players: Game['players']): Game => ({ ...game(id, 6, 4, { doubles: true }), players })
    const four = [p(1, 1, '홍길동', ME), p(1, 2, '백핸드장인(이*영)', 'u2'), p(2, 1, '공격수(김*수)', 'u3'), p(2, 2, '김코치')]

    it('문구의 마지막 줄은 https 주소로 끝난다 — 메신저가 링크로 잡는다', () => {
        expect(SHARE_BRAND_LINE.endsWith(SHARE_URL)).toBe(true)
        expect(SHARE_URL).toBe('https://ntrp.me')
        expect(sessionShareText(sessionOf([game('g1', 6, 4)]), ME).split('\n').at(-1)).toContain('https://ntrp.me')
    })

    it('끄면(기본값 없음) 줄에 대진이 없다 — 점수만', () => {
        const card = sessionShareCard(sessionOf([doubles('g1', four)]), ME)
        expect(card.rows[0].lineup).toBeUndefined()
        expect(JSON.stringify(card)).not.toContain('공격수')
    })

    it('내 자리는 내 닉네임(12-24) — 없으면 「나」, 실명은 싣지 않는다 · 길면 말줄임', () => {
        const mine = (myName?: string | null) => sessionShareCard(sessionOf([doubles('g1', four)]), ME, { names: true, myName }).rows[0].lineup!.mine
        expect(mine('평우')).toBe('평우 · 백핸드장인')
        expect(mine('  ')).toBe('나 · 백핸드장인')
        expect(mine(null)).toBe('나 · 백핸드장인')
        expect(mine('아주아주아주긴닉네임입니다')).toBe('아주아주아주긴… · 백핸드장인')
        expect(JSON.stringify(sessionShareCard(sessionOf([doubles('g1', four)]), ME, { names: true, myName: '평우' }))).not.toMatch(/홍길동/)
    })

    it('켜면 복식은 내 팀 「나 · 파트너」 / 상대 팀 「상대1 · 상대2」 — 회원은 닉네임만, 비회원은 적은 이름', () => {
        const card = sessionShareCard(sessionOf([doubles('g1', four)]), ME, { names: true })
        expect(card.rows[0].lineup).toEqual({ mine: '나 · 백핸드장인', opp: '공격수 · 김코치' })
        expect(JSON.stringify(card)).not.toMatch(/김\*수|이\*영|홍길동/)
    })

    it('단식은 「나」 vs 상대 · 팀2에 서도 내가 앞이다 · 닉네임이 없는 회원은 가린 이름', () => {
        const card = sessionShareCard(sessionOf([{ ...game('g1', 4, 6, { meTeam: 2 }), players: [p(2, 1, '홍길동', ME), p(1, 1, '김*수', 'u3')] }]), ME, { names: true })
        expect(card.rows[0].lineup).toEqual({ mine: '나', opp: '김*수' })
    })

    it('긴 이름은 8자에서 말줄임 — 좁은 줄(400px · 20px)에 이름 둘이 선다', () => {
        const long = [p(1, 1, '나', ME), p(1, 2, '가나다라마바사아자차카타파하', 'u2'), p(2, 1, '아주아주아주긴닉네임입니다요(김*수)', 'u3'), p(2, 2, 'abcdefghijklmnopqrst')]
        const lineup = sessionShareCard(sessionOf([doubles('g1', long)]), ME, { names: true }).rows[0].lineup
        expect(lineup).toEqual({ mine: '나 · 가나다라마바사…', opp: '아주아주아주긴… · abcdefg…' })
        for (const name of [...lineup!.mine.split(' · '), ...lineup!.opp.split(' · ')]) expect(name.length).toBeLessThanOrEqual(SHARE_NAME_MAX)
        // 한글은 글자 크기만큼의 폭이다 — 「vs 」 + 이름 둘 + 「 · 」이 20px 글자로 400px 안
        expect((SHARE_NAME_MAX * 2 + 4) * 20).toBeLessThanOrEqual(400)
    })

    it('두 단(다섯 줄부터)에 이름을 켜면 제목은 한 줄 길이로 자른다 — 줄이 높아져 카드 높이를 넘지 않게', () => {
        const titled = (rows: number, names: boolean) => {
            const games = Array.from({ length: rows }, (_, i) => ({ ...doubles(`g${i}`, four), matchId: 'm1' }))
            const matches = new Map([['m1', { id: 'm1', title: '가'.repeat(30), hostId: ME } as unknown as TennisMatch]])
            return sessionShareCard(sessionOf(games, matches), ME, { names }).title.length
        }
        expect(titled(5, true)).toBe(16)
        expect(titled(4, true)).toBe(22)
        expect(titled(5, false)).toBe(22)
    })
})
