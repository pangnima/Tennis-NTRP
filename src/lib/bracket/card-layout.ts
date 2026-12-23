import type { BracketGame, BracketRound } from './types'

/**
 * 대진표 이미지(1080×1350, 세로 4:5 — 경기 결과 공유 카드와 같은 비율)의 **배치 계산**(순수). 그리는 것은 `card-paint.ts`(캔버스)다.
 *
 * 글자를 줄여 한 장에 욱여넣지 않는다 — 휴대폰 대화창에서 읽을 크기를 지키고, 게임이 많으면 **라운드 경계에서 다음 장**으로 넘긴다
 * (한 라운드는 장 사이에서 잘리지 않는다). **3면 × 4라운드(12명 · 12게임)** · 2면 × 4라운드(8게임)가 한 장에 들어가는 치수다
 * — 가장 흔한 모임이 그림 한 장으로 끝나게 맞췄다.
 */
export const CARD_SIZE = { width: 1080, height: 1350 } as const
export const CARD = {
    pad: 60,
    /** 머리(로고 · 제목 · 한 줄) · 아래 홍보 띠(문구 · 주소 · QR) */
    head: 172,
    foot: 180,
    /** 여러 면 — 「N라운드」 줄 · 게임 줄 · 휴식 줄 · 라운드 사이 */
    roundHead: 44,
    game: 54,
    rest: 36,
    gap: 16,
    /** 1면 — 게임 줄이 곧 라운드다 */
    singleGame: 60,
    singleGap: 12,
} as const
/** 게임 줄이 놓이는 높이 */
export const CARD_BODY = CARD_SIZE.height - CARD.pad * 2 - CARD.head - CARD.foot

/** 휴식 줄 하나에 서는 글자의 어림(한글 1 · 그 밖 0.55) — 26px 글자로 「휴식」 이름표 옆 870px */
const REST_UNITS = 31
const REST_MAX_LINES = 2
/** 카드에 적는 이름의 상한(한글 한 자 = 1) — 게임 줄에 이름 넷이 선다 */
export const CARD_NAME_MAX = 6

const units = (text: string) => [...text].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0x2e7f ? 1 : 0.55), 0)
/** 긴 이름은 말줄임 — 한글 6자 · 영문 10자쯤(글자 수가 아니라 폭의 어림으로 자른다) */
export function clipName(name: string, max = CARD_NAME_MAX): string {
    if (units(name) <= max) return name
    let kept = ''
    for (const ch of name) {
        if (units(kept + ch) > max - 1) break
        kept += ch
    }
    return `${kept.trimEnd()}…`
}

/** 쉬는 사람들을 줄로 — 두 줄까지, 넘으면 마지막에 「외 N명」 */
export function restLines(names: readonly string[]): string[] {
    const lines: string[][] = [[]]
    let shown = 0
    for (const name of names.map((n) => clipName(n))) {
        const line = lines[lines.length - 1]
        if (line.length > 0 && units([...line, name].join(', ')) > REST_UNITS) {
            if (lines.length === REST_MAX_LINES) break
            lines.push([name])
        } else line.push(name)
        shown += 1
    }
    const text = lines.filter((line) => line.length > 0).map((line) => line.join(', '))
    if (shown < names.length && text.length > 0) text[text.length - 1] += ` 외 ${names.length - shown}명`
    return text
}

export type CardBlock = {
    /** 0부터 — 「N라운드」 · 1면이면 「N게임」 */
    round: number
    games: BracketGame[]
    rest: string[]
    height: number
}
export type CardPage = { blocks: CardBlock[]; /** 1면 대진 — 라운드 머리 없이 게임 줄만 */ single: boolean }

/** 위에서부터 채운다 — 장마다 `cap` 높이까지, 라운드는 통째로 */
function fill(blocks: readonly CardBlock[], gap: number, cap: number): CardBlock[][] {
    const pages: CardBlock[][] = []
    let used = 0
    for (const block of blocks) {
        const page = pages[pages.length - 1]
        const needed = page ? gap + block.height : block.height
        if (!page || used + needed > cap) {
            pages.push([block])
            used = block.height
        } else {
            page.push(block)
            used += needed
        }
    }
    return pages
}

/**
 * 라운드들을 장으로 나눈다 — 장마다 `CARD_BODY` 안에, 라운드는 통째로.
 * **장 수는 가장 적게, 높이는 고르게**: 위에서부터 꽉 채우면 마지막 장에 게임 하나만 남는다(9게임 = 8 + 1).
 * 같은 장 수로 채울 수 있는 가장 낮은 높이를 찾아 다시 나눈다(9게임 = 5 + 4).
 */
export function layoutCard(rounds: readonly BracketRound[], nameOf: (id: string) => string): CardPage[] {
    const single = rounds.every((round) => round.games.length <= 1)
    const gap = single ? CARD.singleGap : CARD.gap
    const blocks = rounds.map((round, i): CardBlock => {
        const rest = restLines(round.resting.map(nameOf))
        const games = single ? CARD.singleGame * round.games.length : CARD.roundHead + CARD.game * round.games.length
        return { round: i, games: round.games, rest, height: games + CARD.rest * rest.length }
    })
    const count = fill(blocks, gap, CARD_BODY).length
    let low = Math.max(0, ...blocks.map((block) => block.height))
    let high = CARD_BODY
    while (low < high) {
        const mid = Math.floor((low + high) / 2)
        if (fill(blocks, gap, mid).length <= count) high = mid
        else low = mid + 1
    }
    return fill(blocks, gap, low).map((page) => ({ blocks: page, single }))
}

/** 장 안에서 블록이 시작하는 높이(게임 줄 영역의 위에서부터) */
export function blockOffsets(page: CardPage): number[] {
    const gap = page.single ? CARD.singleGap : CARD.gap
    let y = 0
    return page.blocks.map((block) => {
        const top = y
        y += block.height + gap
        return top
    })
}
