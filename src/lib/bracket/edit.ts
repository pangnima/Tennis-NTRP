import { usesGender } from './players'
import { splitBalanced, splitByLevel } from './split'
import { BRACKET_MAX_PLAYERS, defaultSideNames, isSided, type BracketGender, type BracketMode, type BracketPlayer, type BracketSetup } from './types'

/** 명단을 고치는 순수 규칙 — 화면은 `setDraft((prev) => …)`에 이 함수들을 넣는다(상태 하나 · 함수형 갱신) */

export type NewPlayer = { name: string; gender?: BracketGender; ntrp?: number }

/** 더 넣을 수 있는 사람 수 */
export const roomLeft = (setup: Pick<BracketSetup, 'players'>) => Math.max(0, BRACKET_MAX_PLAYERS - setup.players.length)

/** 새 id의 번호 — 지금 명단의 가장 큰 번호 다음. id는 그 명단 안에서만 겹치지 않으면 된다 */
function nextNumber(players: readonly BracketPlayer[]): number {
    return players.reduce((max, p) => Math.max(max, Number(/^p(\d+)$/.exec(p.id)?.[1] ?? 0)), 0) + 1
}

/** 사람들을 명단 끝에 넣는다 — 상한을 넘는 사람은 버린다. `side` = 넣을 조 · 팀 */
export function addPlayers(setup: BracketSetup, people: readonly NewPlayer[], side = 0): BracketSetup {
    const first = nextNumber(setup.players)
    const added = people.slice(0, roomLeft(setup)).map((person, i): BracketPlayer => ({ id: `p${first + i}`, name: person.name, gender: person.gender, ntrp: person.ntrp, side }))
    return added.length === 0 ? setup : { ...setup, players: [...setup.players, ...added] }
}

export function patchPlayer(setup: BracketSetup, id: string, patch: Partial<Omit<BracketPlayer, 'id'>>): BracketSetup {
    return { ...setup, players: setup.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) }
}

export function removePlayer(setup: BracketSetup, id: string): BracketSetup {
    return { ...setup, players: setup.players.filter((p) => p.id !== id) }
}

const sameNames = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((name, i) => name === b[i])

/**
 * 방식을 바꾼다. 조 · 팀 이름이 **손대지 않은 기본값**이면 새 방식의 기본값으로 바꾼다(「A조」 ↔ 「A팀」) —
 * 고친 이름(「상급조」 · 「강서클럽」)은 그대로 둔다.
 */
export function withMode(setup: BracketSetup, mode: BracketMode): BracketSetup {
    const untouched = sameNames(setup.sideNames, defaultSideNames('group')) || sameNames(setup.sideNames, defaultSideNames('interclub'))
    return { ...setup, mode, sideNames: isSided(mode) && untouched ? defaultSideNames(mode) : setup.sideNames }
}

/**
 * [자동으로 나누기] — 조별은 **실력 순으로 위 · 아래**(상급조 · 중급조), 교류전은 **실력이 비슷한 두 팀**(혼복이면 남녀 수도 맞춘다).
 * 그 밖의 방식에서는 아무것도 하지 않는다.
 */
export function autoSplit(setup: BracketSetup): BracketSetup {
    if (setup.mode === 'group') return { ...setup, players: splitByLevel(setup.players) }
    if (setup.mode === 'interclub') return { ...setup, players: splitBalanced(setup.players, { byGender: usesGender(setup.event) }) }
    return setup
}

/** [자동으로 나누기]가 무엇을 하는지 한 줄 */
export function autoSplitHint(setup: Pick<BracketSetup, 'mode' | 'players'>): string {
    const known = setup.players.some((p) => p.ntrp !== undefined)
    if (setup.mode === 'group') return known ? 'NTRP가 높은 순으로 위 절반이 A가 됩니다.' : 'NTRP를 적지 않아 명단 순서대로 반씩 나눕니다.'
    return known ? '두 팀의 NTRP 합이 비슷해지게 나눕니다.' : 'NTRP를 적지 않아 명단 순서대로 번갈아 나눕니다.'
}

/**
 * 조 · 팀 이름이 비어 있으면 **기본 이름으로 읽는다**(「A조」) — 칸을 지우는 동안 대진표와 경고에 「「」에 4명 이상」처럼 빈 이름이 서지 않게.
 * 저장하는 값은 그대로 두고(지운 칸에 글자가 저절로 차면 고쳐 쓸 수 없다) 읽는 쪽만 채운다. 빈 칸이 없으면 같은 설정을 돌려준다.
 */
export function withSideDefaults(setup: BracketSetup): BracketSetup {
    if (setup.sideNames.every((name) => name.trim() !== '')) return setup
    const fallback = defaultSideNames(setup.mode)
    return { ...setup, sideNames: setup.sideNames.map((name, i) => name.trim() || fallback[i]) }
}

/** 예시 명단 — 남 4 · 여 4, NTRP가 고루 섞여 네 방식 · 다섯 종목 어느 것으로 바꿔도 대진이 나온다 */
export const EXAMPLE_ROSTER: readonly NewPlayer[] = [
    { name: '김민준', gender: 'male', ntrp: 3.5 }, { name: '이서연', gender: 'female', ntrp: 3.0 },
    { name: '박지훈', gender: 'male', ntrp: 4.0 }, { name: '최수아', gender: 'female', ntrp: 2.5 },
    { name: '정도윤', gender: 'male', ntrp: 3.0 }, { name: '강하은', gender: 'female', ntrp: 3.5 },
    { name: '조현우', gender: 'male', ntrp: 2.5 }, { name: '윤지유', gender: 'female', ntrp: 3.0 },
]

/**
 * [예시로 채워 보기] — **빈 명단에만** 예시 여덟 명을 넣는다(적어 둔 명단을 덮지 않는다). 조 · 팀은 번갈아 A · B.
 * 검색으로 처음 온 사람이 명단을 치기 전에 결과를 본다 — 지우는 길은 [전체 지우기] 하나다.
 */
export function fillExample(setup: BracketSetup): BracketSetup {
    if (setup.players.length > 0) return setup
    const filled = addPlayers(setup, EXAMPLE_ROSTER)
    return { ...filled, players: filled.players.map((player, i) => ({ ...player, side: i % 2 })) }
}

/** 이름 칸에 붙여넣은 글이 **명단 통째**인가 — 줄이 둘 이상이거나 쉼표로 셋 이상. 한 사람의 이름이면 그대로 칸에 들어간다 */
export function looksLikeRoster(text: string): boolean {
    const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '')
    return lines.length >= 2 || text.split(/[,，、]/).filter((part) => part.trim() !== '').length >= 3
}
