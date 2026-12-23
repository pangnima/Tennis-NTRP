import { playersBySide, teamSize } from './players'
import { fairnessText, maxPartnerRepeat, partnerText, summarizeBracket, type BracketSummary } from './rounds'
import { cleanTitle, shownName } from './text'
import { EVENT_LABEL, MODE_LABEL, isSided, type BracketGame, type BracketResult, type BracketSetup } from './types'

/** 받는 사람이 들어올 주소 — 문구의 마지막 줄 · 이미지의 QR. `https://`가 있어야 메신저가 링크로 잡는다 */
export const BRACKET_URL = 'https://ntrp.me/bracket'
export const BRACKET_HOST = 'ntrp.me/bracket'
/** 문구의 맨 아래 줄 · 이미지의 홍보 띠 */
export const BRACKET_TAGLINE = '가입 없이 만드는 테니스 대진표'
export const DEFAULT_TITLE = '테니스 대진표'

export const bracketTitle = (setup: Pick<BracketSetup, 'title'>) => cleanTitle(setup.title) || DEFAULT_TITLE

/** id → 적는 이름 */
export function nameLookup(setup: Pick<BracketSetup, 'players'>): (id: string) => string {
    const names = new Map(setup.players.map((p) => [p.id, shownName(p.name)]))
    return (id) => names.get(id) ?? '이름 없음'
}

/** 「홍길동 · 김영희 vs 박철수 · 이민정」 — 복식은 이름 순서가 자리다(포 · 백) */
export function gameText(game: BracketGame, nameOf: (id: string) => string): string {
    const team = (ids: readonly string[]) => ids.map(nameOf).join(' · ')
    return `${team(game.team1)} vs ${team(game.team2)}`
}

/** 머리 아래 한 줄 — 「복식 · 무작위 · 8명 · 총 8게임」 */
export function bracketSubtitle(setup: BracketSetup, result: Pick<BracketResult, 'rounds'>): string {
    const games = result.rounds.reduce((sum, round) => sum + round.games.length, 0)
    return [EVENT_LABEL[setup.event], MODE_LABEL[setup.mode], `${setup.players.length}명`, `총 ${games}게임`].join(' · ')
}

/** 조 · 팀을 말하는 한 줄 — 조별 「A조 4명 · B조 4명」 · 교류전 「A팀 vs B팀」. 그 밖의 방식은 없다 */
export function sidesLine(setup: BracketSetup): string | null {
    if (setup.mode === 'interclub') return setup.sideNames.slice(0, 2).join(' vs ')
    if (setup.mode !== 'group') return null
    return playersBySide(setup.players, setup.sideNames.length).map((list, i) => `${setup.sideNames[i]} ${list.length}명`).join(' · ')
}

/** 한 라운드에 게임이 하나뿐인 대진(1면) — 「1라운드 · 1코트」 대신 「1게임」으로 줄여 적는다 */
export const isSingleFile = (result: Pick<BracketResult, 'rounds'>) => result.rounds.every((round) => round.games.length <= 1)

/** 게임 줄의 앞머리 — 여러 면이면 「1코트」(조별은 「1코트 [A조]」) */
export function courtLabel(game: BracketGame, setup: BracketSetup): string {
    return `${game.court}코트${sideTag(game, setup, ' ')}`.trimEnd()
}

/** 조별 게임의 조 이름표 「[A조] 」 — 그 밖의 방식은 빈 글자 */
function sideTag(game: BracketGame, setup: BracketSetup, before = ''): string {
    return setup.mode === 'group' && game.side !== undefined ? `${before}[${setup.sideNames[game.side]}] ` : ''
}

/** 공정성 한 줄 — 조별 · 교류전은 조 · 팀마다 한 줄씩(「A조 1인당 3~4게임 · 휴식 0~1회」). 인원이 다른 팀 사이의 차이는 피할 수 없어 팀 안에서 본다 */
export function fairnessLines(setup: BracketSetup, summary: BracketSummary, result?: Pick<BracketResult, 'rounds'>): string[] {
    const lists = isSided(setup.mode) ? playersBySide(setup.players, setup.sideNames.length) : [setup.players]
    return lists.flatMap((list, i) => {
        const ids = list.map((p) => p.id).filter((id) => id in summary.plays)
        if (ids.length === 0) return []
        // 대진을 넘겨받았으면 「같은 파트너」도 함께 말한다(복식만)
        const partner = result ? partnerText(maxPartnerRepeat(result, ids)) : ''
        return [`${lists.length > 1 ? `${setup.sideNames[i]} ` : ''}${fairnessText(ids, summary)}${partner ? ` · ${partner}` : ''}`]
    })
}

/**
 * 공유 문구 — 단톡방에 그대로 붙이는 글자 대진표. 이모지는 쓰지 않는다.
 *   12월 정기모임
 *   복식 · 무작위 · 8명 · 총 8게임
 *   이름 순서는 포 · 백입니다.
 *
 *   1라운드
 *   1코트 홍길동 · 김영희 vs 박철수 · 이민정
 *   휴식 최지훈, 정수진
 *   …
 *   1인당 3~4게임 · 휴식 0~1회
 *
 *   가입 없이 만드는 테니스 대진표 https://ntrp.me/bracket
 */
export function bracketShareText(setup: BracketSetup, result: Pick<BracketResult, 'rounds'>): string {
    const nameOf = nameLookup(setup)
    const single = isSingleFile(result)
    const head = [bracketTitle(setup), bracketSubtitle(setup, result), sidesLine(setup), teamSize(setup.event) === 2 ? '이름 순서는 포 · 백입니다.' : null]
    const body = result.rounds.flatMap((round, r) => {
        const rest = round.resting.length > 0 ? [`휴식 ${round.resting.map(nameOf).join(', ')}`] : []
        // 1면이어도 조별이면 어느 조의 게임인지 적는다(화면 · 이미지에는 있었다)
        if (single) return [`${r + 1}게임 ${round.games.map((g) => `${sideTag(g, setup)}${gameText(g, nameOf)}`).join('')}`, ...rest]
        return ['', `${r + 1}라운드`, ...round.games.map((g) => `${courtLabel(g, setup)} ${gameText(g, nameOf)}`), ...rest]
    })
    const fairness = fairnessLines(setup, summarizeBracket(result), result)
    return [...head.filter((line): line is string => !!line), ...(single ? [''] : []), ...body, '', ...fairness, '', `${BRACKET_TAGLINE} ${BRACKET_URL}`].join('\n')
}
