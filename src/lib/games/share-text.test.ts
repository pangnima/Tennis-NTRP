import { describe, expect, it } from 'vitest'

import type { Game, TennisMatch } from '@/types'

import { groupGamesIntoSessions } from './list'
import { SHARE_BRAND_LINE, SHARE_CARD_ROWS, sessionRatingMove, sessionShareCard, sessionShareRows, sessionShareText, sessionShareTitle } from './share-text'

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
