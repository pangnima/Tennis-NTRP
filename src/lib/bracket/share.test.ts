import { describe, expect, it } from 'vitest'

import { BRACKET_FAQ, bracketJsonLd } from './about'
import { buildBracket } from './build'
import { CARD, CARD_BODY, blockOffsets, clipName, layoutCard, restLines } from './card-layout'
import { durationText, fairnessText, maxPartnerRepeat, partnerText, rangeText, summarizeBracket } from './rounds'
import { BRACKET_URL, bracketShareText, nameLookup } from './share-text'
import { splitBalanced, splitByLevel } from './split'
import { EMPTY_SETUP, type BracketPlayer, type BracketSetup } from './types'

const roster = (count: number, over: (i: number) => Partial<BracketPlayer> = () => ({})): BracketPlayer[] =>
    Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `선수${i + 1}`, side: 0, ...over(i) }))
const setup = (over: Partial<BracketSetup>): BracketSetup => ({ ...EMPTY_SETUP, ...over })

describe('요약 — 공정성을 한 줄로', () => {
    it('게임 · 라운드 · 시간 · 1인당 게임과 휴식', () => {
        const base = setup({ mode: 'random', players: roster(5), perPlayer: 4 })
        const summary = summarizeBracket(buildBracket(base))
        expect(summary).toMatchObject({ games: 5, rounds: 5, minutes: 150 })
        expect(Object.values(summary.plays)).toEqual([4, 4, 4, 4, 4])
        expect(fairnessText(base.players.map((p) => p.id), summary)).toBe('1인당 4게임 · 휴식 1회')
    })

    it('범위와 시간의 글자', () => {
        expect(rangeText([3, 4, 3], '게임')).toBe('3~4게임')
        expect(rangeText([2, 2], '회')).toBe('2회')
        expect(rangeText([], '게임')).toBe('0게임')
        expect([30, 60, 90, 150].map(durationText)).toEqual(['약 30분', '약 1시간', '약 1시간 30분', '약 2시간 30분'])
    })
})

describe('공유 문구 — 단톡방에 붙이는 글자 대진표', () => {
    it('여러 면 — 제목 · 한 줄 · 라운드 · 코트 · 휴식 · 마지막 줄의 주소', () => {
        const base = setup({ mode: 'random', title: '12월 정기모임', courts: 2, perPlayer: 2, players: roster(9) })
        const text = bracketShareText(base, buildBracket(base))
        const lines = text.split('\n')
        expect(lines.slice(0, 3)).toEqual(['12월 정기모임', '복식 · 무작위 · 9명 · 총 5게임', '이름 순서는 포 · 백입니다.'])
        expect(lines).toContain('1라운드')
        expect(lines.filter((line) => /^[12]코트 .+ · .+ vs .+ · .+$/.test(line))).toHaveLength(5)
        expect(lines.some((line) => line.startsWith('휴식 선수'))).toBe(true)
        expect(lines[lines.length - 1]).toBe(`가입 없이 만드는 테니스 대진표 ${BRACKET_URL}`)
        expect(text).not.toMatch(/\p{Extended_Pictographic}/u)
    })

    it('1면은 「N게임」으로 줄여 적고, 제목이 없으면 「테니스 대진표」', () => {
        const base = setup({ mode: 'random', event: 'singles', perPlayer: 2, players: roster(3) })
        const lines = bracketShareText(base, buildBracket(base)).split('\n')
        expect(lines[0]).toBe('테니스 대진표')
        expect(lines.filter((line) => /^\d게임 선수\d vs 선수\d$/.test(line))).toHaveLength(3)
        expect(lines).not.toContain('이름 순서는 포 · 백입니다.')
        expect(lines).not.toContain('1라운드')
    })

    it('조별은 조를 적고, 교류전은 팀 이름을 맞세운다', () => {
        const group = setup({ mode: 'group', courts: 2, sideNames: ['상급조', '중급조'], players: roster(8, (i) => ({ side: i < 4 ? 0 : 1 })) })
        const groupText = bracketShareText(group, buildBracket(group))
        expect(groupText).toContain('상급조 4명 · 중급조 4명')
        expect(groupText).toContain('1코트 [상급조] ')
        expect(groupText).toContain('중급조 1인당 4게임 · 휴식 0회')
        const club = setup({ mode: 'interclub', sideNames: ['강서', '양천'], players: roster(8, (i) => ({ side: i < 4 ? 0 : 1 })) })
        expect(bracketShareText(club, buildBracket(club)).split('\n')[2]).toBe('강서 vs 양천')
    })
})

describe('이미지 배치 — 라운드는 장 사이에서 잘리지 않는다', () => {
    const pagesOf = (over: Partial<BracketSetup>) => {
        const base = setup(over)
        const result = buildBracket(base)
        return { result, pages: layoutCard(result.rounds, nameLookup(base)) }
    }
    const fits = (pages: ReturnType<typeof layoutCard>) => pages.every((page) => {
        const offsets = blockOffsets(page)
        const last = page.blocks.length - 1
        return offsets[last] + page.blocks[last].height <= CARD_BODY
    })

    it('2면 × 4라운드(8게임)는 한 장', () => {
        const { pages } = pagesOf({ mode: 'random', courts: 2, perPlayer: 4, players: roster(8) })
        expect(pages).toHaveLength(1)
        expect(pages[0].blocks).toHaveLength(4)
        expect(fits(pages)).toBe(true)
    })

    it('3면 × 4라운드(12명 · 12게임)도 한 장 — 가장 흔한 모임이 그림 한 장으로 끝난다', () => {
        const { result, pages } = pagesOf({ mode: 'random', courts: 3, perPlayer: 4, players: roster(12) })
        expect(result.rounds).toHaveLength(4)
        expect(pages).toHaveLength(1)
        expect(fits(pages)).toBe(true)
    })

    it('게임이 많으면 여러 장 — 모든 라운드가 순서대로 한 번씩, 장마다 높이 안', () => {
        for (const over of [
            { mode: 'ntrp' as const, courts: 4, perPlayer: 8, players: roster(24) }, // 48게임
            { mode: 'random' as const, courts: 1, perPlayer: 8, players: roster(11) }, // 1면 22게임 + 휴식
            { mode: 'group' as const, courts: 3, perPlayer: 6, players: roster(20, (i) => ({ side: i < 12 ? 0 : 1 })) },
        ]) {
            const { result, pages } = pagesOf(over)
            expect(pages.length).toBeGreaterThan(1)
            expect(pages.flatMap((page) => page.blocks.map((b) => b.round))).toEqual(result.rounds.map((_, i) => i))
            expect(pages.flatMap((page) => page.blocks.flatMap((b) => b.games))).toEqual(result.rounds.flatMap((r) => r.games))
            expect(fits(pages)).toBe(true)
        }
    })

    it('장 수는 가장 적게, 높이는 고르게 — 마지막 장에 게임 하나만 남기지 않는다', () => {
        const { pages } = pagesOf({ mode: 'random', courts: 1, perPlayer: 4, players: roster(9) }) // 9게임 + 휴식 줄
        expect(pages.map((page) => page.blocks.length)).toEqual([5, 4])
        expect(fits(pages)).toBe(true)
    })

    it('1면은 라운드 머리 없이 게임 줄만', () => {
        const { pages } = pagesOf({ mode: 'random', courts: 1, perPlayer: 2, players: roster(4) })
        expect(pages[0].single).toBe(true)
        expect(pages[0].blocks[0].height).toBe(CARD.singleGame)
    })

    it('쉬는 사람은 두 줄까지 — 넘으면 「외 N명」, 긴 이름은 말줄임', () => {
        expect(restLines(['홍길동', '김영희'])).toEqual(['홍길동, 김영희'])
        const many = restLines(Array.from({ length: 30 }, (_, i) => `선수${i + 1}`))
        expect(many).toHaveLength(2)
        expect(many[1]).toMatch(/ 외 \d+명$/)
        expect(restLines([])).toEqual([])
        expect(clipName('가나다라마바사아')).toBe('가나다라마…')
        expect(clipName('홍길동')).toBe('홍길동')
    })
})

describe('[자동으로 나누기]', () => {
    const levels = [4.5, 2.0, 3.5, 3.0, 4.0, 2.5, 3.0]

    it('조별 — NTRP 순으로 위 절반이 A조(홀수면 A조가 한 명 많다), 명단 순서는 그대로', () => {
        const players = roster(7, (i) => ({ ntrp: levels[i] }))
        const split = splitByLevel(players)
        expect(split.map((p) => p.id)).toEqual(players.map((p) => p.id))
        expect(split.filter((p) => p.side === 0).map((p) => p.ntrp).sort()).toEqual([3, 3.5, 4, 4.5])
        expect(split.filter((p) => p.side === 1).map((p) => p.ntrp).sort()).toEqual([2, 2.5, 3])
    })

    it('조별 — NTRP가 없으면 명단 순서대로 반', () => {
        expect(splitByLevel(roster(5)).map((p) => p.side)).toEqual([0, 0, 0, 1, 1])
    })

    it('교류전 — 인원 차 ≤ 1, 두 팀의 NTRP 합이 비슷하다', () => {
        const players = roster(8, (i) => ({ ntrp: [4.5, 4.0, 4.0, 3.5, 3.0, 3.0, 2.5, 2.0][i] }))
        const split = splitBalanced(players)
        const sum = (side: number) => split.filter((p) => p.side === side).reduce((acc, p) => acc + (p.ntrp ?? 0), 0)
        expect(split.filter((p) => p.side === 0)).toHaveLength(4)
        expect(Math.abs(sum(0) - sum(1))).toBeLessThanOrEqual(0.5)
    })

    it('교류전 혼복 — 남녀를 따로 나눠 두 팀의 남녀 수를 맞춘다', () => {
        const players = roster(8, (i) => ({ gender: i < 5 ? 'male' : 'female', ntrp: levels[i % levels.length] }))
        const split = splitBalanced(players, { byGender: true })
        const count = (side: number, gender: string) => split.filter((p) => p.side === side && p.gender === gender).length
        expect(Math.abs(count(0, 'male') - count(1, 'male'))).toBeLessThanOrEqual(1)
        expect(Math.abs(count(0, 'female') - count(1, 'female'))).toBeLessThanOrEqual(1)
        expect(split.filter((p) => p.side === 0)).toHaveLength(4)
    })
})

describe('알아 둘 것 — 말없이 달라지지 않는다(12-24)', () => {
    it('48게임 상한에 걸리면 1인당 게임 수가 줄었다고 말한다', () => {
        const capped = buildBracket(setup({ mode: 'random', courts: 4, perPlayer: 8, players: roster(40) }))
        expect(capped.warnings.some((line) => line.includes('48개까지'))).toBe(true)
        const fits = buildBracket(setup({ mode: 'random', courts: 2, perPlayer: 4, players: roster(8) }))
        expect(fits.warnings.some((line) => line.includes('48개까지'))).toBe(false)
    })

    it('같은 이름 · 빈 이름을 알린다', () => {
        const twins = buildBracket(setup({ players: roster(5, (i) => (i < 2 ? { name: '홍길동' } : i === 2 ? { name: ' ' } : {})) }))
        expect(twins.warnings.some((line) => line.includes('같은 이름'))).toBe(true)
        expect(twins.warnings.some((line) => line.includes('이름이 빈'))).toBe(true)
        expect(buildBracket(setup({ players: roster(5) })).warnings).toEqual([])
    })

    it('조별 1면의 문구에도 어느 조의 게임인지 적는다', () => {
        const base = setup({ mode: 'group', courts: 1, perPlayer: 2, players: roster(8, (i) => ({ side: i % 2 })) })
        const text = bracketShareText(base, buildBracket(base))
        expect(text).toMatch(/1게임 \[[AB]조\] /)
        expect(text).toContain('[A조]')
        expect(text).toContain('[B조]')
    })
})

describe('같은 파트너 — 엔진이 피한 결과를 숫자로(12-24)', () => {
    it('같은 두 사람이 한 편이 된 횟수의 최댓값', () => {
        const rounds = [
            { games: [{ court: 1, team1: ['a', 'b'], team2: ['c', 'd'] }], resting: [] },
            { games: [{ court: 1, team1: ['b', 'a'], team2: ['c', 'e'] }], resting: ['d'] },
        ]
        expect(maxPartnerRepeat({ rounds })).toBe(2)
        expect(maxPartnerRepeat({ rounds }, ['c', 'd', 'e'])).toBe(1)
        expect(maxPartnerRepeat({ rounds: [] })).toBe(0)
    })

    it('문구 — 한 번뿐이면 「중복 없음」, 단식이면 말하지 않는다', () => {
        expect(partnerText(1)).toBe('파트너 중복 없음')
        expect(partnerText(3)).toBe('같은 파트너 최대 3번')
        expect(partnerText(0)).toBe('')
        const singles = setup({ event: 'singles', players: roster(4), perPlayer: 2 })
        expect(bracketShareText(singles, buildBracket(singles))).not.toContain('파트너')
        const doubles = setup({ players: roster(8), perPlayer: 2, courts: 2 })
        expect(bracketShareText(doubles, buildBracket(doubles))).toMatch(/파트너 중복 없음|같은 파트너 최대 \d번/)
    })
})

describe('검색용 구조화 데이터 — 화면의 문답과 같은 글자(12-24)', () => {
    it('웹 도구 하나와 문답 전부를 싣고, 스크립트 태그를 닫는 글자가 없다', () => {
        const text = bracketJsonLd('https://ntrp.me/')
        const data = JSON.parse(text) as { '@graph': Array<{ '@type': string; url?: string; mainEntity?: Array<{ name: string }> }> }
        const [app, faq] = data['@graph']
        expect(app['@type']).toBe('WebApplication')
        expect(app.url).toBe('https://ntrp.me/bracket')
        expect(faq.mainEntity?.map((q) => q.name)).toEqual(BRACKET_FAQ.map((item) => item.q))
        expect(text).not.toContain('<')
    })
})
