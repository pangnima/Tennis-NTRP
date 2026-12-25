import { describe, expect, it } from 'vitest'

import { buildBracket } from '@/lib/bracket/build'
import type { Handoff } from '@/lib/bracket/handoff'
import { BRACKET_MAX_GAMES, BRACKET_MAX_PLAYERS, EMPTY_SETUP, EVENT_HINT, type BracketGame, type BracketPlayer, type BracketSetup } from '@/lib/bracket/types'

import {
    IMPORT_FILL_NTRP, IMPORT_ME, ODD_MIXED_LABEL, importBlockers, importDefaults, importMatchType, importSummary, importTypeOptions, isOddMixed, missingNtrpCount,
    planImport, planUpserts, suggestMe, validateImportPlan, type ImportChoice, type ImportPlan,
} from './bracket-import'

const roster = (count: number, over: (i: number) => Partial<BracketPlayer> = () => ({})): BracketPlayer[] =>
    Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `선수${i + 1}`, side: 0, ...over(i) }))
const setup = (over: Partial<BracketSetup>): BracketSetup => ({ ...EMPTY_SETUP, ...over })
const handoffOf = (s: BracketSetup): Handoff => ({ setup: s, result: buildBracket(s) })
const choice = (over: Partial<ImportChoice> = {}): ImportChoice => ({ meId: null, fillNtrp: IMPORT_FILL_NTRP, withGames: true, matchType: 'mixed_doubles', ...over })
const gender = (pattern: string) => (i: number): Partial<BracketPlayer> => ({ gender: pattern[i] === 'm' ? 'male' : pattern[i] === 'f' ? 'female' : undefined })

describe('종목 — 대진표의 종목을 매칭의 종목으로', () => {
    it('대진표의 「복식」 안내가 말하는 대로다 — 성별을 받지 않아 혼복(잡)에서 시작하고 복식 셋으로 바꿀 수 있다', () => {
        const plain = setup({ event: 'doubles', players: roster(4) })
        expect(EVENT_HINT.doubles).toContain(ODD_MIXED_LABEL)
        expect(importMatchType(plain)).toBe('mixed_doubles')
        expect(isOddMixed(plain)).toBe(true)
        expect(importTypeOptions(plain).map((o) => o.value)).toEqual(expect.arrayContaining(['men_doubles', 'women_doubles', 'mixed_doubles']))
    })
    it('혼복 · 남복 · 여복 · 단식은 그대로', () => {
        for (const event of ['mixed_doubles', 'men_doubles', 'women_doubles', 'singles'] as const) {
            expect(importMatchType(setup({ event, players: roster(4) }))).toBe(event)
        }
    })

    it('「복식(성별 무관)」 — 전원 남 = 남복 · 전원 여 = 여복 · 그 밖은 혼복', () => {
        expect(importMatchType(setup({ players: roster(4, gender('mmmm')) }))).toBe('men_doubles')
        expect(importMatchType(setup({ players: roster(4, gender('ffff')) }))).toBe('women_doubles')
        expect(importMatchType(setup({ players: roster(4, gender('mmff')) }))).toBe('mixed_doubles')
        expect(importMatchType(setup({ players: roster(4, gender('mmmf')) }))).toBe('mixed_doubles')
        expect(importMatchType(setup({ players: roster(4, gender('mmm-')) }))).toBe('mixed_doubles')
        // 성별을 아무도 적지 않았다 — 작성기의 「복식」은 성별을 묻지 않는다(가장 흔한 길)
        expect(importMatchType(setup({ players: roster(8) }))).toBe('mixed_doubles')
    })

    it('「혼복(잡)」 — 혼복으로 들어가는데 남녀 수가 다르거나 모르는 사람이 있다(남3여1 · 여3남1도)', () => {
        expect(isOddMixed(setup({ players: roster(8) }))).toBe(true)
        expect(isOddMixed(setup({ players: roster(4, gender('mmmf')) }))).toBe(true)
        expect(isOddMixed(setup({ event: 'mixed_doubles', players: roster(4, gender('mfff')) }))).toBe(true)
        expect(isOddMixed(setup({ event: 'mixed_doubles', players: roster(4, gender('mf-m')) }))).toBe(true)
        expect(isOddMixed(setup({ event: 'mixed_doubles', players: roster(4, gender('mfmf')) }))).toBe(false)
        expect(isOddMixed(setup({ players: roster(4, gender('mmff')) }))).toBe(false)
        expect(isOddMixed(setup({ players: roster(4, gender('mmmm')) }))).toBe(false)
        expect(isOddMixed(setup({ event: 'singles', players: roster(4) }))).toBe(false)
    })

    it('종목 선택지 — 자리 수가 같은 종목만, 「혼복(잡)」이면 혼복 칸의 이름이 바뀐다', () => {
        expect(importTypeOptions(setup({ event: 'singles', players: roster(4) })).map((o) => o.value)).toEqual(['singles'])
        const odd = importTypeOptions(setup({ players: roster(8) }))
        expect(odd.map((o) => o.value)).toEqual(['men_doubles', 'women_doubles', 'mixed_doubles'])
        expect(odd[2].label).toBe(ODD_MIXED_LABEL)
        expect(importTypeOptions(setup({ event: 'mixed_doubles', players: roster(4, gender('mfmf')) }))[2].label).toBe('혼복')
    })
})

describe('「명단에서 나」의 제안', () => {
    const s = setup({ players: roster(4, (i) => ({ name: ['홍길동', ' 길동이 ', 'Kim', '박'][i] })) })
    it('닉네임이나 실명과 같은 줄이 하나면 그 줄', () => {
        expect(suggestMe(s, { name: '홍길동', nickname: '없는닉' })).toBe('p1')
        expect(suggestMe(s, { name: '없는이름', nickname: '길동이' })).toBe('p2')
        expect(suggestMe(s, { name: null, nickname: 'kim' })).toBe('p3')
    })
    it('없거나 둘 이상이면 제안하지 않는다', () => {
        expect(suggestMe(s, { name: '이몽룡', nickname: '몽룡' })).toBeNull()
        expect(suggestMe(s, { name: '홍길동', nickname: '길동이' })).toBeNull()
        expect(suggestMe(s, { name: null, nickname: null })).toBeNull()
        expect(suggestMe(setup({ players: roster(2, () => ({ name: '' })) }), { name: '', nickname: '' })).toBeNull()
    })
})

describe('폼의 처음 값과 요약', () => {
    it('방 제목 = 모임 이름 · 정원 = 인원(나 포함) · 길이 = 라운드 × 30분을 고를 수 있는 길이로 올림', () => {
        const h = handoffOf(setup({ title: '12월 정기모임', players: roster(8), courts: 2, perPlayer: 4 }))
        expect(h.result.rounds).toHaveLength(4)
        expect(importDefaults(h, 'p1')).toEqual({ title: '12월 정기모임', matchType: 'mixed_doubles', capacity: '8', duration: '120' })
        // 내가 명단에 없으면 호스트 한 자리가 더 든다
        expect(importDefaults(h, null).capacity).toBe('9')
        expect(importSummary(h)).toBe('8명 · 8게임 · 복식 · 무작위')
    })

    it('길이는 선택지로 올린다 — 5라운드(150분) · 7라운드(210분 → 240분) · 아주 길면 가장 긴 것', () => {
        const rounds = (n: number): Handoff => ({ setup: setup({ players: roster(4) }), result: { rounds: Array.from({ length: n }, () => ({ games: [], resting: [] })), warnings: [] } })
        expect(importDefaults(rounds(5), null).duration).toBe('150')
        expect(importDefaults(rounds(7), null).duration).toBe('240')
        expect(importDefaults(rounds(20), null).duration).toBe('360')
        expect(importDefaults(rounds(0), null).duration).toBe('120')
    })

    it('정원은 2~50명 안 — 40명에 내가 더해져도 41명', () => {
        expect(importDefaults(handoffOf(setup({ players: roster(BRACKET_MAX_PLAYERS), courts: 4 })), null).capacity).toBe('41')
        expect(importDefaults({ setup: setup({ players: roster(1) }), result: { rounds: [], warnings: [] } }, 'p1').capacity).toBe('2')
    })
})

describe('계획 — 비회원 목록과 예정 게임', () => {
    const h = handoffOf(setup({ mode: 'ntrp', players: roster(8, (i) => ({ ntrp: i < 3 ? undefined : 3.5, gender: i % 2 ? 'female' : 'male' })), courts: 2 }))

    it('빈 NTRP는 기본값 2.0으로, 적은 값은 그대로', () => {
        expect(IMPORT_FILL_NTRP).toBe(2)
        expect(missingNtrpCount(h.setup, null)).toBe(3)
        const plan = planImport(h, choice())
        expect(plan.guests.map((g) => g.ntrp)).toEqual([2, 2, 2, 3.5, 3.5, 3.5, 3.5, 3.5])
        expect(planImport(h, choice({ fillNtrp: 3 })).guests[0].ntrp).toBe(3)
    })

    it('「나」는 비회원으로 만들지 않고 게임 자리에만 선다', () => {
        const plan = planImport(h, choice({ meId: 'p1' }))
        expect(plan.guests).toHaveLength(7)
        expect(plan.guests.map((g) => g.name)).not.toContain('선수1')
        expect(missingNtrpCount(h.setup, 'p1')).toBe(2)
        const mine = h.result.rounds.flatMap((r) => r.games).filter((g) => [...g.team1, ...g.team2].includes('p1')).length
        expect(plan.games.filter((g) => g.includes(IMPORT_ME))).toHaveLength(mine)
        expect(mine).toBeGreaterThan(0)
        // 내가 없으면 어느 게임에도 「나」가 없다
        expect(planImport(h, choice()).games.flat()).not.toContain(IMPORT_ME)
    })

    it('게임은 라운드 · 코트 순서 그대로, 자리는 [팀1 포, 팀1 백, 팀2 포, 팀2 백]', () => {
        const plan = planImport(h, choice())
        const flat = h.result.rounds.flatMap((r) => r.games)
        expect(plan.games).toHaveLength(flat.length)
        const nameOf = (id: string) => h.setup.players.find((p) => p.id === id)?.name
        plan.games.forEach((game, i) => {
            expect(game.map((seat) => plan.guests[seat].name)).toEqual([...flat[i].team1, ...flat[i].team2].map(nameOf))
        })
    })

    it('성별 — 남복 = 남 · 여복 = 여로 고정, 혼복 · 단식은 대진표의 값(없으면 비운다)', () => {
        expect(planImport(h, choice({ matchType: 'men_doubles' })).guests.every((g) => g.gender === 'male')).toBe(true)
        expect(planImport(h, choice({ matchType: 'women_doubles' })).guests.every((g) => g.gender === 'female')).toBe(true)
        expect(planImport(h, choice()).guests.map((g) => g.gender).slice(0, 2)).toEqual(['male', 'female'])
        const blank = handoffOf(setup({ players: roster(4) }))
        expect(planImport(blank, choice()).guests.every((g) => !('gender' in g))).toBe(true)
    })

    it('대진 게임을 끄면 사람만 들어간다', () => {
        const plan = planImport(h, choice({ withGames: false }))
        expect(plan.games).toEqual([])
        expect(plan.guests).toHaveLength(8)
    })

    it('조별 — 대진이 안 나온 조의 사람도 명단에는 든다', () => {
        const group = handoffOf(setup({ mode: 'group', players: roster(6, (i) => ({ side: i < 4 ? 0 : 1 })) }))
        const playing = new Set(group.result.rounds.flatMap((r) => r.games).flatMap((g) => [...g.team1, ...g.team2]))
        expect(playing.has('p5')).toBe(false)
        const plan = planImport(group, choice())
        expect(plan.guests.map((g) => g.name)).toContain('선수5')
        expect(validateImportPlan(plan, 'mixed_doubles')).toBeNull()
    })

    it('`save_match_games`의 줄 — 스코어 없는 예정 게임, 회원은 나 하나', () => {
        const plan = planImport(h, choice({ meId: 'p1' }))
        const upserts = planUpserts(plan, 'me-uuid', 'mixed_doubles')
        expect(upserts).toHaveLength(plan.games.length)
        for (const [i, row] of upserts.entries()) {
            expect(row.sets).toEqual([])
            expect(row.id).toBeUndefined()
            expect(row.players.map((p) => `${p.team}:${p.slot}`)).toEqual(['1:1', '1:2', '2:1', '2:2'])
            row.players.forEach((p, seat) => {
                if (plan.games[i][seat] === IMPORT_ME) expect(p).toEqual({ team: p.team, slot: p.slot, userId: 'me-uuid' })
                else expect(p).toMatchObject({ name: plan.guests[plan.games[i][seat]].name, ntrp: plan.guests[plan.games[i][seat]].ntrp })
            })
        }
        const singles = handoffOf(setup({ event: 'singles', players: roster(4) }))
        expect(planUpserts(planImport(singles, choice({ matchType: 'singles' })), 'me', 'singles')[0].players.map((p) => `${p.team}:${p.slot}`)).toEqual(['1:1', '2:1'])
    })
})

describe('가져올 수 없는 까닭 — 매칭을 만들기 전에 본다', () => {
    const ok = handoffOf(setup({ players: roster(8) }))
    const manyGames = (count: number): Handoff => {
        const game: BracketGame = { court: 1, team1: ['p1', 'p2'], team2: ['p3', 'p4'] }
        return { setup: setup({ players: roster(4) }), result: { rounds: Array.from({ length: count }, () => ({ games: [game], resting: [] })), warnings: [] } }
    }

    it('보통의 대진표는 막히지 않는다', () => {
        expect(importBlockers(ok, choice())).toEqual([])
        expect(importBlockers(ok, choice({ meId: 'p3' }))).toEqual([])
    })

    it('빈 이름 · 같은 이름을 막는다 — 「나」로 고른 줄은 비회원이 아니라 견주지 않는다', () => {
        const blank = handoffOf(setup({ players: roster(4, (i) => (i === 0 ? { name: ' ' } : {})) }))
        expect(importBlockers(blank, choice())[0]).toContain('이름이 빈')
        expect(importBlockers(blank, choice({ meId: 'p1' }))).toEqual([])
        const twin = handoffOf(setup({ players: roster(4, (i) => (i === 1 ? { name: '선수1 ' } : {})) }))
        expect(importBlockers(twin, choice())[0]).toContain('같은 이름')
        expect(importBlockers(twin, choice({ meId: 'p2' }))).toEqual([])
    })

    it('이름 20자는 받는다 — 더 긴 이름은 작성기가 20자로 자른다', () => {
        const long = handoffOf(setup({ players: roster(4, (i) => (i === 0 ? { name: '가'.repeat(25) } : {})) }))
        expect(importBlockers(long, choice())).toEqual([])
        expect(planImport(long, choice()).guests[0].name).toBe('가'.repeat(20))
    })

    it('인원 — 40명은 받고 41명은 막는다', () => {
        const at = (count: number): Handoff => ({ setup: setup({ players: roster(count) }), result: manyGames(1).result })
        expect(importBlockers(at(BRACKET_MAX_PLAYERS), choice())).toEqual([])
        expect(importBlockers(at(BRACKET_MAX_PLAYERS + 1), choice())[0]).toContain('40명')
    })

    it('게임 — 48게임은 받고 49게임은 막는다(대진을 끄면 세지 않는다)', () => {
        expect(importBlockers(manyGames(BRACKET_MAX_GAMES), choice())).toEqual([])
        expect(importBlockers(manyGames(BRACKET_MAX_GAMES + 1), choice())[0]).toContain('48게임')
        expect(importBlockers(manyGames(BRACKET_MAX_GAMES + 1), choice({ withGames: false }))).toEqual([])
    })

    it('자리 수와 종목이 다르면 막는다 — 복식 대진을 단식으로', () => {
        expect(importBlockers(ok, choice({ matchType: 'singles' }))[0]).toContain('자리 수')
    })

    it('빈 NTRP가 있는데 넣을 값이 틀리면 막는다 — 다 적혀 있으면 보지 않는다', () => {
        expect(importBlockers(ok, choice({ fillNtrp: Number.NaN }))[0]).toContain('NTRP')
        expect(importBlockers(ok, choice({ fillNtrp: 7.5 }))[0]).toContain('NTRP')
        const filled = handoffOf(setup({ mode: 'ntrp', players: roster(4, () => ({ ntrp: 3 })) }))
        expect(importBlockers(filled, choice({ fillNtrp: Number.NaN }))).toEqual([])
    })

    it('「나」로 고른 줄이 명단에 없으면 막는다', () => {
        expect(importBlockers(ok, choice({ meId: 'p99' }))[0]).toContain('명단에서 나')
    })
})

describe('서버의 재검증 — 브라우저가 보낸 계획을 그대로 믿지 않는다', () => {
    const base = planImport(handoffOf(setup({ players: roster(8) })), choice({ meId: 'p1' }))
    const withGuests = (guests: ImportPlan['guests']): ImportPlan => ({ guests, games: [] })
    const guests = (count: number) => Array.from({ length: count }, (_, i) => ({ name: `g${i}`, ntrp: 3 }))

    it('만든 계획은 통과한다', () => {
        expect(validateImportPlan(base, 'mixed_doubles')).toBeNull()
        expect(validateImportPlan({ guests: [], games: [] }, 'singles')).toBeNull()
    })

    it('이름 — 1~20자 · 서로 달라야 한다(앞뒤 빈칸은 뺀다)', () => {
        expect(validateImportPlan(withGuests([{ name: '가'.repeat(20), ntrp: 3 }]), 'singles')).toBeNull()
        expect(validateImportPlan(withGuests([{ name: '가'.repeat(21), ntrp: 3 }]), 'singles')).toContain('1~20자')
        expect(validateImportPlan(withGuests([{ name: '  ', ntrp: 3 }]), 'singles')).toContain('1~20자')
        expect(validateImportPlan(withGuests([{ name: '김', ntrp: 3 }, { name: ' 김 ', ntrp: 3 }]), 'singles')).toContain('같은 이름')
    })

    it('NTRP 1~7 · 성별은 둘 중 하나', () => {
        expect(validateImportPlan(withGuests([{ name: '김', ntrp: 1 }, { name: '이', ntrp: 7 }]), 'singles')).toBeNull()
        for (const ntrp of [0.9, 7.1, Number.NaN]) expect(validateImportPlan(withGuests([{ name: '김', ntrp }]), 'singles')).toContain('NTRP')
        expect(validateImportPlan(withGuests([{ name: '김', ntrp: 3, gender: 'x' as 'male' }]), 'singles')).not.toBeNull()
    })

    it('40명 · 48게임이 상한', () => {
        expect(validateImportPlan(withGuests(guests(BRACKET_MAX_PLAYERS)), 'singles')).toBeNull()
        expect(validateImportPlan(withGuests(guests(BRACKET_MAX_PLAYERS + 1)), 'singles')).toContain('40명')
        const games = (count: number): ImportPlan => ({ guests: guests(2), games: Array.from({ length: count }, () => [0, 1]) })
        expect(validateImportPlan(games(BRACKET_MAX_GAMES), 'singles')).toBeNull()
        expect(validateImportPlan(games(BRACKET_MAX_GAMES + 1), 'singles')).toContain('48게임')
    })

    it('게임 — 종목의 자리 수 · 명단 안의 번호 · 한 게임에 같은 사람 한 번', () => {
        const g = guests(4)
        expect(validateImportPlan({ guests: g, games: [[0, 1, 2, 3], [IMPORT_ME, 1, 2, 3]] }, 'men_doubles')).toBeNull()
        expect(validateImportPlan({ guests: g, games: [[0, 1]] }, 'men_doubles')).toContain('자리 수')
        expect(validateImportPlan({ guests: g, games: [[0, 1, 2, 3]] }, 'singles')).toContain('자리 수')
        for (const game of [[0, 1, 2, 4], [0, 1, 2, -2], [0, 0, 2, 3], [IMPORT_ME, IMPORT_ME, 2, 3], [0, 1, 2, 1.5], [0, 1, 2, Number.NaN]]) {
            expect(validateImportPlan({ guests: g, games: [game] }, 'men_doubles'), JSON.stringify(game)).not.toBeNull()
        }
    })

    it('모양이 어긋난 값(손댄 요청)은 읽지 않는다', () => {
        for (const plan of [null, {}, { guests: 'x', games: [] }, { guests: [], games: 'x' }, { guests: [null], games: [] }, { guests: [{ name: 1, ntrp: 3 }], games: [] }, { guests: [{ name: '김', ntrp: '3' }], games: [] }, { guests: [], games: ['01'] }]) {
            expect(validateImportPlan(plan as unknown as ImportPlan, 'singles'), JSON.stringify(plan)).not.toBeNull()
        }
    })
})
