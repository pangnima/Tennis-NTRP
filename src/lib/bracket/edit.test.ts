import { describe, expect, it } from 'vitest'

import { addPlayers, autoSplit, autoSplitHint, patchPlayer, removePlayer, roomLeft, withMode, withSideDefaults, fillExample, looksLikeRoster, EXAMPLE_ROSTER } from './edit'
import { cleanName, cleanTitle, ntrpText, parseNtrpText, shownName, typed } from './text'
import { buildBracket } from './build'
import { BRACKET_MAX_PLAYERS, EMPTY_SETUP, EVENT_ORDER, MODE_ORDER, NAME_MAX, TITLE_MAX, type BracketPlayer, type BracketSetup } from './types'

const roster = (count: number, over: (i: number) => Partial<BracketPlayer> = () => ({})): BracketPlayer[] =>
    Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `선수${i + 1}`, side: 0, ...over(i) }))
const setup = (over: Partial<BracketSetup>): BracketSetup => ({ ...EMPTY_SETUP, ...over })

describe('명단 고치기', () => {
    it('넣은 사람은 명단 끝에 — id는 가장 큰 번호 다음(뺀 자리를 다시 쓰지 않는다)', () => {
        const base = removePlayer(setup({ players: roster(3) }), 'p2')
        const next = addPlayers(base, [{ name: '홍길동', gender: 'male', ntrp: 3.5 }, { name: '김영희' }], 1)
        expect(next.players.map((p) => p.id)).toEqual(['p1', 'p3', 'p4', 'p5'])
        expect(next.players[2]).toEqual({ id: 'p4', name: '홍길동', gender: 'male', ntrp: 3.5, side: 1 })
        expect(next.players[3]).toMatchObject({ name: '김영희', side: 1 })
    })

    it('상한(40명)을 넘는 사람은 버린다 — 자리가 없으면 그대로', () => {
        const almost = setup({ players: roster(BRACKET_MAX_PLAYERS - 1) })
        expect(roomLeft(almost)).toBe(1)
        const full = addPlayers(almost, [{ name: '가' }, { name: '나' }])
        expect(full.players).toHaveLength(BRACKET_MAX_PLAYERS)
        expect(full.players.at(-1)?.name).toBe('가')
        expect(addPlayers(full, [{ name: '다' }])).toBe(full)
        expect(roomLeft(full)).toBe(0)
    })

    it('한 사람만 고치고 뺀다 — 다른 줄은 그대로', () => {
        const base = setup({ players: roster(3) })
        const patched = patchPlayer(base, 'p2', { ntrp: 4, side: 1 })
        expect(patched.players[1]).toMatchObject({ id: 'p2', name: '선수2', ntrp: 4, side: 1 })
        expect(patched.players[0]).toBe(base.players[0])
        expect(removePlayer(base, 'p2').players.map((p) => p.id)).toEqual(['p1', 'p3'])
    })
})

describe('방식 바꾸기 — 조 · 팀 이름', () => {
    it('손대지 않은 기본 이름은 새 방식의 기본값으로(「A조」 ↔ 「A팀」)', () => {
        const group = withMode(setup({ mode: 'random' }), 'group')
        expect(group.sideNames).toEqual(['A조', 'B조'])
        expect(withMode(group, 'interclub').sideNames).toEqual(['A팀', 'B팀'])
    })

    it('고친 이름은 그대로 둔다 — 조 · 팀이 없는 방식으로 갔다 와도', () => {
        const named = setup({ mode: 'interclub', sideNames: ['강서', '양천'] })
        expect(withMode(named, 'group').sideNames).toEqual(['강서', '양천'])
        expect(withMode(withMode(named, 'random'), 'interclub').sideNames).toEqual(['강서', '양천'])
    })
})

describe('[자동으로 나누기]', () => {
    const levels = [4, 2.5, 3.5, 3, 4.5, 2]

    it('조별 = NTRP 위 절반이 A · 교류전 = 두 팀의 합이 비슷하게', () => {
        const players = roster(6, (i) => ({ ntrp: levels[i] }))
        const group = autoSplit(setup({ mode: 'group', players }))
        expect(group.players.filter((p) => p.side === 0).map((p) => p.ntrp).sort()).toEqual([3.5, 4, 4.5])
        const club = autoSplit(setup({ mode: 'interclub', players }))
        const sum = (side: number) => club.players.filter((p) => p.side === side).reduce((total, p) => total + (p.ntrp ?? 0), 0)
        expect(club.players.filter((p) => p.side === 0)).toHaveLength(3)
        expect(Math.abs(sum(0) - sum(1))).toBeLessThanOrEqual(0.5)
    })

    it('조 · 팀이 없는 방식에서는 아무것도 하지 않는다', () => {
        const base = setup({ mode: 'ntrp', players: roster(6) })
        expect(autoSplit(base)).toBe(base)
    })

    it('무엇을 하는지 한 줄 — NTRP를 적었는지에 따라 다르다', () => {
        const known = roster(4, (i) => ({ ntrp: levels[i] }))
        expect(autoSplitHint({ mode: 'group', players: known })).toContain('높은 순')
        expect(autoSplitHint({ mode: 'group', players: roster(4) })).toContain('명단 순서대로 반씩')
        expect(autoSplitHint({ mode: 'interclub', players: known })).toContain('NTRP 합')
        expect(autoSplitHint({ mode: 'interclub', players: roster(4) })).toContain('번갈아')
    })
})

describe('글자 다듬기', () => {
    it('이름 — 링크의 구분자와 보이지 않는 글자를 걷고 20자로', () => {
        expect(cleanName('  홍,길|동~;  ')).toBe('홍 길 동')
        expect(cleanName('홍\u200b길\u0007동')).toBe('홍길동')
        expect(cleanName('가'.repeat(NAME_MAX + 5))).toHaveLength(NAME_MAX)
        expect(cleanTitle('나'.repeat(TITLE_MAX + 5))).toHaveLength(TITLE_MAX)
    })

    it('비워 둔 이름도 자리는 있다', () => {
        expect(shownName('   ')).toBe('이름 없음')
        expect(shownName(' 홍길동 ')).toBe('홍길동')
    })

    it('치는 중의 값은 빈칸을 지우지 않는다(「김 」 다음 글자가 붙지 않게)', () => {
        expect(typed('김 ', NAME_MAX)).toBe('김 ')
        expect(typed('김,영희', NAME_MAX)).toBe('김 영희')
        expect(typed('가'.repeat(30), NAME_MAX)).toHaveLength(NAME_MAX)
    })

    it('NTRP 칸 — 빈 칸은 안 적음, 1.0~7.0 밖 · 숫자 아님은 받지 않는다', () => {
        expect(parseNtrpText('')).toBeUndefined()
        expect(parseNtrpText('  ')).toBeUndefined()
        expect(parseNtrpText('3.')).toBe(3)
        expect(parseNtrpText('3.25')).toBe(3.3)
        expect(parseNtrpText('7')).toBe(7)
        expect([parseNtrpText('0.5'), parseNtrpText('7.5'), parseNtrpText('삼'), parseNtrpText('12'), parseNtrpText('-3')]).toEqual([null, null, null, null, null])
        expect([ntrpText(undefined), ntrpText(3), ntrpText(2.5)]).toEqual(['', '3.0', '2.5'])
    })
})

describe('빈 조 · 팀 이름은 기본 이름으로 읽는다(12-24)', () => {
    it('빈 칸만 채우고 적은 이름은 지킨다 — 저장하는 값은 그대로', () => {
        const base = { ...EMPTY_SETUP, mode: 'group' as const, sideNames: ['상급조', ' '] }
        expect(withSideDefaults(base).sideNames).toEqual(['상급조', 'B조'])
        expect(base.sideNames).toEqual(['상급조', ' '])
        expect(withSideDefaults({ ...base, mode: 'interclub', sideNames: ['', ''] }).sideNames).toEqual(['A팀', 'B팀'])
    })

    it('빈 칸이 없으면 같은 설정을 돌려준다(다시 계산하지 않게)', () => {
        const base = { ...EMPTY_SETUP, sideNames: ['A조', 'B조'] }
        expect(withSideDefaults(base)).toBe(base)
    })
})

describe('[예시로 채워 보기] · 이름 칸에 붙인 명단(12-24)', () => {
    it('빈 명단에만 예시 여덟 명을 넣는다 — 적어 둔 명단은 덮지 않는다', () => {
        const filled = fillExample(EMPTY_SETUP)
        expect(filled.players.map((p) => p.name)).toEqual(EXAMPLE_ROSTER.map((p) => p.name))
        expect(filled.players.map((p) => p.side)).toEqual([0, 1, 0, 1, 0, 1, 0, 1])
        const mine = addPlayers(EMPTY_SETUP, [{ name: '홍길동' }])
        expect(fillExample(mine)).toBe(mine)
    })

    it('예시는 네 방식 · 다섯 종목 어느 것으로도 대진이 나온다', () => {
        for (const mode of MODE_ORDER) for (const event of EVENT_ORDER) {
            const result = buildBracket({ ...fillExample(EMPTY_SETUP), mode, event })
            expect(result.rounds.length, `${mode} · ${event}`).toBeGreaterThan(0)
        }
    })

    it('줄이 둘 이상이거나 쉼표로 셋 이상이면 명단이다 — 이름 하나는 그대로 칸에', () => {
        expect(looksLikeRoster('홍길동\n김영희')).toBe(true)
        expect(looksLikeRoster('홍길동, 김영희, 박철수')).toBe(true)
        expect(looksLikeRoster('홍길동')).toBe(false)
        expect(looksLikeRoster('홍길동\n')).toBe(false)
        expect(looksLikeRoster('Tom, Lee')).toBe(false)
    })
})
