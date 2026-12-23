import { describe, expect, it } from 'vitest'

import { buildBracket } from './build'
import { SHARE_MAX_LENGTH, decodeShare, encodeShare, parseDraft } from './codec'
import { BRACKET_MAX_PLAYERS, EMPTY_SETUP, type BracketPlayer, type BracketSetup } from './types'

const roster = (count: number, over: (i: number) => Partial<BracketPlayer> = () => ({})): BracketPlayer[] =>
    Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `선수${i + 1}`, side: 0, ...over(i) }))
const setup = (over: Partial<BracketSetup>): BracketSetup => ({ ...EMPTY_SETUP, ...over })
/** 글자를 그대로 base64url로 — 손댄 링크를 만든다 */
const pack = (payload: string) => `b1.${Buffer.from(payload, 'utf8').toString('base64url')}`

describe('링크 해시 — 대진표 한 장을 주소에 담는다', () => {
    const cases: BracketSetup[] = [
        setup({ mode: 'random', players: roster(8), courts: 2, title: '12월 정기모임' }),
        setup({ mode: 'ntrp', event: 'mixed_doubles', seed: 123456, players: roster(6, (i) => ({ gender: i % 2 ? 'female' : 'male', ntrp: 2.5 + (i % 4) * 0.5 })) }),
        setup({ mode: 'group', basis: 'random', courts: 2, sideNames: ['상급조', '중급조'], players: roster(9, (i) => ({ side: i < 5 ? 0 : 1 })) }),
        setup({ mode: 'interclub', event: 'singles', sideNames: ['강서클럽', '양천클럽'], players: roster(7, (i) => ({ side: i < 3 ? 0 : 1, ntrp: 3.5 })) }),
        setup({ mode: 'ntrp', players: roster(BRACKET_MAX_PLAYERS), courts: 4, perPlayer: 5 }),
    ]

    it.each(cases)('왕복하면 같은 설정 · 같은 대진이다 — $mode · $event', (original) => {
        const result = buildBracket(original)
        const back = decodeShare(encodeShare(original, result))
        expect(back?.setup).toEqual(original)
        expect(back?.result.rounds).toEqual(result.rounds)
    })

    it('`#`이 붙은 해시도 읽고, 주소에 쓸 수 있는 글자만 쓴다', () => {
        const original = cases[0]
        const code = encodeShare(original, buildBracket(original))
        expect(code).toMatch(/^b1\.[A-Za-z0-9_-]+$/)
        expect(decodeShare(`#${code}`)?.setup).toEqual(original)
    })

    it('40명 · 48게임도 상한 길이 안이다', () => {
        const big = setup({ mode: 'ntrp', courts: 4, perPlayer: 8, players: roster(BRACKET_MAX_PLAYERS, () => ({ name: '가나다라마바사아자차카타파하가나다라마바', gender: 'male', ntrp: 3.5 })) })
        expect(encodeShare(big, buildBracket(big)).length).toBeLessThan(SHARE_MAX_LENGTH)
    })

    it('결과를 담는다 — 받은 쪽은 엔진을 돌리지 않는다(담긴 게임 그대로)', () => {
        const original = cases[0]
        const result = buildBracket(original)
        const swapped = { rounds: [...result.rounds].reverse() }
        expect(decodeShare(encodeShare(original, swapped))?.result.rounds).toEqual(swapped.rounds)
    })

    it('이름을 비워 둔 사람도 자리는 있다', () => {
        const original = setup({ players: roster(4, (i) => (i === 0 ? { name: '  ' } : {})) })
        expect(decodeShare(encodeShare(original, buildBracket(original)))?.setup.players[0].name).toBe('이름 없음')
    })

    it('읽지 못하면 null — 손상 · 모르는 판 · 너무 긺 · 빈 값', () => {
        const good = encodeShare(cases[0], buildBracket(cases[0]))
        expect(decodeShare('')).toBeNull()
        expect(decodeShare('#')).toBeNull()
        expect(decodeShare('#result')).toBeNull()
        expect(decodeShare(good.replace('b1.', 'b9.'))).toBeNull()
        expect(decodeShare(good.slice(0, 40))).toBeNull()
        expect(decodeShare(`${good}!!`)).toBeNull()
        expect(decodeShare(`b1.${'A'.repeat(SHARE_MAX_LENGTH)}`)).toBeNull()
        expect(decodeShare(pack('아무 글자'))).toBeNull()
    })

    it('범위 밖 값은 거절한다 — 없는 선수 번호 · 한 라운드에 두 번 · 조 번호 · NTRP · 면 수', () => {
        const ok = 'r.d.1.4.n.1|제목|A조,B조|가~-0,나~-0,다~-0,라~-0|1-01:23'
        expect(decodeShare(pack(ok))?.result.rounds[0].games[0]).toEqual({ court: 1, team1: ['p1', 'p2'], team2: ['p3', 'p4'] })
        expect(decodeShare(pack(ok.replace('1-01:23', '1-01:29')))).toBeNull() // 없는 선수
        expect(decodeShare(pack(ok.replace('1-01:23', '1-01:23,2-01:23')))).toBeNull() // 같은 라운드에 두 번
        expect(decodeShare(pack(ok.replace('1-01:23', '1-01:2')))).toBeNull() // 팀 크기가 다르다
        expect(decodeShare(pack(ok.replace('가~-0', '가~-5')))).toBeNull() // 없는 조
        expect(decodeShare(pack(ok.replace('가~-0', '가~-090')))).toBeNull() // NTRP 9.0
        expect(decodeShare(pack(ok.replace('r.d.1.4', 'r.d.9.4')))).toBeNull() // 9면
        expect(decodeShare(pack(ok.replace('r.d.1.4', 'z.d.1.4')))).toBeNull() // 모르는 방식
        expect(decodeShare(pack(ok.replace('|1-01:23', '')))).toBeNull() // 칸이 모자라다
    })

    it('대진 없이 명단만 담긴 링크도 읽는다', () => {
        const back = decodeShare(pack('n.x.2.3.r.a|모임|청팀,백팀|가~m030,나~f125|'))
        expect(back?.result.rounds).toEqual([])
        expect(back?.setup).toMatchObject({ mode: 'ntrp', event: 'mixed_doubles', courts: 2, perPlayer: 3, basis: 'random', seed: 10, sideNames: ['청팀', '백팀'] })
        expect(back?.setup.players).toEqual([{ id: 'p1', name: '가', gender: 'male', ntrp: 3, side: 0 }, { id: 'p2', name: '나', gender: 'female', ntrp: 2.5, side: 1 }])
    })
})

describe('로컬 저장 — 모양이 어긋난 값은 버린다', () => {
    it('왕복하면 같은 설정', () => {
        const original = setup({ mode: 'group', event: 'mixed_doubles', title: '모임 ', players: roster(3, (i) => ({ gender: 'female', ntrp: 3, side: i % 2 })) })
        expect(parseDraft(JSON.stringify(original))).toEqual(original)
    })

    it('깨진 글자 · 다른 모양 · 범위 밖 값', () => {
        expect(parseDraft(null)).toBeNull()
        expect(parseDraft('{')).toBeNull()
        expect(parseDraft('[]')).toBeNull()
        expect(parseDraft(JSON.stringify({ ...EMPTY_SETUP, mode: 'tournament' }))).toBeNull()
        expect(parseDraft(JSON.stringify({ ...EMPTY_SETUP, courts: 9 }))).toBeNull()
        const loose = parseDraft(JSON.stringify({ ...EMPTY_SETUP, players: [{ id: 'p1', name: '가', ntrp: 99, gender: 'x', side: 7 }, { id: 'p1', name: '중복' }, null] }))
        expect(loose?.players).toEqual([{ id: 'p1', name: '가', gender: undefined, ntrp: undefined, side: 0 }])
    })
})

describe('조 이름 하나가 비어도 다른 이름은 지킨다(12-24)', () => {
    it('빈 칸만 기본 이름이 된다', () => {
        const players = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, name: `선수${i}`, side: i % 2 }))
        const base = { ...EMPTY_SETUP, mode: 'group' as const, sideNames: ['상급조', ''], players }
        const opened = decodeShare(encodeShare(base, buildBracket({ ...base, sideNames: ['상급조', 'B조'] })))
        expect(opened?.setup.sideNames).toEqual(['상급조', 'B조'])
    })
})
