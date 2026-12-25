/**
 * 공개 대진표 작성기(`/bracket`)의 타입과 상한 — 순수 모듈.
 *
 * **로그인 없이 쓰는 화면이라 DB와 닿지 않는다.** 명단은 브라우저에만 있고(로컬 저장 · 링크 해시) 서버로 가지 않는다.
 * 대진은 매칭 보드와 **같은 엔진**(`lib/games/lineup.ts` `buildLineup`)으로 짠다 — 약속(출전 편차 ≤ 1 · 반복 회피 · 포/백)이 같다.
 * 저장하는 것은 설정(`BracketSetup`) 하나고 결과는 설정에서 매번 계산한다(낡은 결과라는 상태가 없다).
 */

/** 대진 방식 — 넷. 토너먼트(2차)는 이 유니온에 갈래를 더한다 */
export type BracketMode = 'random' | 'ntrp' | 'group' | 'interclub'
/** 종목 — 「복식」은 성별을 묻지 않는 복식(기본). 남복 · 여복은 종목이 곧 성별이라 역시 묻지 않는다. 성별을 받는 것은 혼복뿐 */
export type BracketEvent = 'doubles' | 'mixed_doubles' | 'men_doubles' | 'women_doubles' | 'singles'
export type BracketGender = 'male' | 'female'
/** 조 · 팀 안에서 짝을 맞추는 기준(조별 · 교류전) */
export type BracketBasis = 'ntrp' | 'random'

export type BracketPlayer = {
    /** 이름과 따로 둔다 — 이름을 고쳐도 대진이 바뀌지 않는다 */
    id: string
    name: string
    gender?: BracketGender
    ntrp?: number
    /** 조 · 팀의 번호(0 = A). 조별 · 교류전에서만 뜻이 있고, 다른 방식에서는 값을 지닌 채 쉰다 */
    side: number
}

export type BracketSetup = {
    mode: BracketMode
    event: BracketEvent
    courts: number
    perPlayer: number
    seed: number
    basis: BracketBasis
    /** 모임 이름(선택) — 문구의 첫 줄 · 이미지 머리 */
    title: string
    /** 조 · 팀 이름 — 길이 `SIDE_COUNT` */
    sideNames: string[]
    players: BracketPlayer[]
}

/** 게임 하나 — 팀은 선수 id의 배열이고 **순서가 자리다**(`[포, 백]`, `lib/games/lineup-sides.ts`) */
export type BracketGame = {
    court: number
    /** 조별에서 이 게임의 조. 교류전은 team1 = 0번 팀 · team2 = 1번 팀이라 비운다 */
    side?: number
    team1: string[]
    team2: string[]
}
export type BracketRound = { games: BracketGame[]; /** 이 라운드에 쉬는 사람 */ resting: string[] }
export type BracketResult = { rounds: BracketRound[]; warnings: string[] }

export const BRACKET_MAX_PLAYERS = 40
/** 한 번에 만드는 게임 수 — 4면 × 12라운드. 매칭 보드의 20(`LINEUP_MAX_GAMES`)은 16명 · 4면 · 3시간(24게임)에 모자라다 */
export const BRACKET_MAX_GAMES = 48
export const NAME_MAX = 20
export const TITLE_MAX = 30
export const SIDE_NAME_MAX = 10
/** 조 · 팀의 수 — 계산은 2~4를 받고(`mode-group.ts`) 1차 화면은 둘이다 */
export const SIDE_COUNT = 2
/** 게임 하나의 어림 시간 — 매칭 보드의 권장값(`recommendPerPlayer`)과 같은 30분 */
export const ROUND_MINUTES = 30

export const MODE_LABEL: Record<BracketMode, string> = { random: '무작위', ntrp: 'NTRP 균형', group: '조별', interclub: '교류전' }
export const MODE_HINT: Record<BracketMode, string> = {
    random: '실력과 상관없이 파트너와 상대가 골고루 섞입니다.',
    ntrp: '팀의 NTRP 합이 비슷해지도록 짝을 맞춥니다.',
    group: '조를 나눠 같은 조 안에서만 대진을 만듭니다.',
    interclub: '같은 팀끼리 짝이 되어 상대 팀과만 겨룹니다.',
}
/**
 * 종목의 안내 한 줄 — 설명이 필요한 종목에만 둔다. 「복식」은 성별을 받지 않아, 남자만 넣어도 매칭으로 가져가면
 * 혼복(잡)에서 시작한다(`lib/matches/bracket-import.ts`의 `importMatchType` — 성별을 모르면 혼복).
 */
export const EVENT_HINT: Partial<Record<BracketEvent, string>> = {
    doubles: '성별을 묻지 않고 짝만 짜는 복식입니다. 매칭으로 가져가면 혼복(잡)으로 시작하며, 가져오기 화면에서 남복 · 여복 · 혼복으로 직접 바꿀 수 있습니다.',
    mixed_doubles: '혼복은 명단에서 성별을 받아 팀마다 1남 1녀로 짝을 맞춥니다.',
}
export const EVENT_LABEL: Record<BracketEvent, string> = { doubles: '복식', mixed_doubles: '혼복', men_doubles: '남복', women_doubles: '여복', singles: '단식' }
export const EVENT_ORDER: readonly BracketEvent[] = ['doubles', 'mixed_doubles', 'men_doubles', 'women_doubles', 'singles']
export const MODE_ORDER: readonly BracketMode[] = ['random', 'ntrp', 'group', 'interclub']
export const GENDER_LABEL: Record<BracketGender, string> = { male: '남', female: '여' }

/** 방식마다의 기본 이름 — 조별은 「A조 · B조」, 교류전은 「A팀 · B팀」 */
export function defaultSideNames(mode: BracketMode): string[] {
    const suffix = mode === 'interclub' ? '팀' : '조'
    return Array.from({ length: SIDE_COUNT }, (_, i) => `${String.fromCharCode(65 + i)}${suffix}`)
}

/** 조 · 팀을 나누는 방식인가 */
export const isSided = (mode: BracketMode) => mode === 'group' || mode === 'interclub'

export const EMPTY_SETUP: BracketSetup = {
    mode: 'random', event: 'doubles', courts: 1, perPlayer: 4, seed: 1, basis: 'ntrp', title: '', sideNames: defaultSideNames('group'), players: [],
}
