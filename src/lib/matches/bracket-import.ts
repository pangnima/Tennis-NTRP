import type { Handoff } from '@/lib/bracket/handoff'
import { gamePlayers, summarizeBracket } from '@/lib/bracket/rounds'
import { cleanName, cleanTitle } from '@/lib/bracket/text'
import { BRACKET_MAX_GAMES, BRACKET_MAX_PLAYERS, EVENT_LABEL, MODE_LABEL, NAME_MAX, type BracketSetup } from '@/lib/bracket/types'
import { MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { fixedGuestGender, seatOf, type BoardUpsert } from '@/lib/games/board'
import { seatCount, type GamePlayerInput } from '@/lib/games/input'
import { CAPACITY_MAX, CAPACITY_MIN } from '@/lib/matches/fee'
import { DEFAULT_DURATION_MINUTES, DURATION_OPTIONS } from '@/lib/matches/when'
import type { MatchType } from '@/types'

/**
 * 대진표(`/bracket`)를 **매칭으로 가져오는 규칙** — 순수 함수(vitest). 화면은 `components/matches/bracket-import/`,
 * 저장은 `lib/actions/bracket-import.ts`(매칭을 만든 뒤 비회원 → 예정 게임 순서로).
 *
 * 대진표의 사람은 **명단의 비회원**으로 들어간다(`match_guests` — 이름이 곧 열쇠). 회원으로 잇는 것은 「나」 한 줄뿐이다 —
 * 다른 회원은 만든 뒤 초대 링크에서 자기 이름을 골라 이어받는다(`claim_match_guest`). 대진은 **예정 게임**(스코어 없는 줄)으로 들어간다.
 * 라운드 · 코트 이름표는 매칭 게임에 칸이 없어 **순서만** 지킨다.
 */

/** 성비가 맞지 않거나 성별을 적지 않은 복식 — 매칭 종목은 혼복으로 저장하고 가져오기 화면에서만 이렇게 부른다(오너 결정 12-24) */
export const ODD_MIXED_LABEL = '혼복(잡)'
/** NTRP를 적지 않은 사람에게 주는 기본값(오너 결정 12-24) — 만든 뒤 호스트가 비회원 줄의 [수정]으로 고친다 */
export const IMPORT_FILL_NTRP = 2
/** 게임 자리의 「나」 — 그 밖의 값은 `guests`의 번호다 */
export const IMPORT_ME = -1

export type ImportGuest = { name: string; ntrp: number; gender?: 'male' | 'female' }
/**
 * 서버로 가는 계획 — 비회원 목록과 게임들. 게임은 자리의 배열이다: `[팀1 포, 팀1 백, 팀2 포, 팀2 백]`(단식은 `[팀1, 팀2]`),
 * 값은 `guests`의 번호(나는 `IMPORT_ME`). 선수 스냅샷을 따로 싣지 않는다 — 서버가 `guests`에서 다시 만든다.
 */
export type ImportPlan = { guests: ImportGuest[]; games: number[][] }

export type ImportChoice = {
    /** 명단에서 「나」인 줄의 id — null이면 나는 호스트일 뿐 대진에는 없다 */
    meId: string | null
    /** NTRP를 적지 않은 사람에게 줄 값 */
    fillNtrp: number
    /** 대진 게임도 예정 게임으로 함께 넣는다 */
    withGames: boolean
    matchType: MatchType
}

const genders = (setup: Pick<BracketSetup, 'players'>) => setup.players.map((p) => p.gender)

/**
 * 대진표의 종목 → 매칭의 종목. 혼복 · 남복 · 여복 · 단식은 그대로다. **「복식(성별 무관)」**은 매칭에 없는 종목이라
 * 전원 남 = 남복 · 전원 여 = 여복 · 그 밖(섞임 · 모름) = 혼복으로 간다.
 */
export function importMatchType(setup: Pick<BracketSetup, 'event' | 'players'>): MatchType {
    if (setup.event !== 'doubles') return setup.event
    const all = genders(setup)
    if (all.length > 0 && all.every((g) => g === 'male')) return 'men_doubles'
    if (all.length > 0 && all.every((g) => g === 'female')) return 'women_doubles'
    return 'mixed_doubles'
}

/** 혼복으로 들어가지만 남녀 수가 같지 않거나 성별을 모르는 사람이 있다 — 「혼복(잡)」 */
export function isOddMixed(setup: Pick<BracketSetup, 'event' | 'players'>): boolean {
    if (importMatchType(setup) !== 'mixed_doubles') return false
    const all = genders(setup)
    const men = all.filter((g) => g === 'male').length
    const women = all.filter((g) => g === 'female').length
    return men + women !== all.length || men !== women
}

/** 폼의 종목 선택지 — 자리 수가 대진과 같은 종목만(단식 대진은 단식, 복식 대진은 복식 셋). 「혼복(잡)」이면 혼복 칸의 이름이 바뀐다 */
export function importTypeOptions(setup: Pick<BracketSetup, 'event' | 'players'>): { value: MatchType; label: string }[] {
    if (setup.event === 'singles') return [{ value: 'singles', label: MATCH_TYPE_LABELS.singles }]
    const mixed = isOddMixed(setup) ? ODD_MIXED_LABEL : MATCH_TYPE_LABELS.mixed_doubles
    return [
        { value: 'men_doubles', label: MATCH_TYPE_LABELS.men_doubles },
        { value: 'women_doubles', label: MATCH_TYPE_LABELS.women_doubles },
        { value: 'mixed_doubles', label: mixed },
    ]
}

const sameName = (a: string, b: string | null | undefined) => !!b && a.toLowerCase() === cleanName(b).toLowerCase()

/** 「명단에서 나」의 제안 — 이름이 내 닉네임 · 실명과 같은 줄이 **하나뿐**일 때 그 줄(둘 이상이면 고르게 둔다) */
export function suggestMe(setup: Pick<BracketSetup, 'players'>, me: { name?: string | null; nickname?: string | null }): string | null {
    const hits = setup.players.filter((p) => {
        const name = cleanName(p.name)
        return name !== '' && (sameName(name, me.nickname) || sameName(name, me.name))
    })
    return hits.length === 1 ? hits[0].id : null
}

/** 폼의 처음 값 — 방 제목 = 모임 이름 · 정원 = 인원(나 포함) · 길이 = 라운드 × 30분을 고를 수 있는 길이로 올림 */
export function importDefaults(handoff: Handoff, meId: string | null): { title: string; matchType: MatchType; capacity: string; duration: string } {
    const { setup, result } = handoff
    const people = setup.players.length + (meId === null ? 1 : 0)
    const minutes = summarizeBracket(result).minutes
    const duration = minutes <= 0 ? DEFAULT_DURATION_MINUTES : DURATION_OPTIONS.find((m) => m >= minutes) ?? DURATION_OPTIONS[DURATION_OPTIONS.length - 1]
    return {
        title: cleanTitle(setup.title),
        matchType: importMatchType(setup),
        capacity: String(Math.min(CAPACITY_MAX, Math.max(CAPACITY_MIN, people))),
        duration: String(duration),
    }
}

/** 카드의 요약 한 줄 — 「8명 · 8게임 · 복식 · 무작위」 */
export function importSummary(handoff: Handoff): string {
    const { setup, result } = handoff
    return [`${setup.players.length}명`, `${summarizeBracket(result).games}게임`, EVENT_LABEL[setup.event], MODE_LABEL[setup.mode]].join(' · ')
}

/** 비회원으로 들어갈 사람들(「나」를 뺀 명단) */
const guestRows = (setup: Pick<BracketSetup, 'players'>, meId: string | null) => setup.players.filter((p) => p.id !== meId)

/** NTRP를 적지 않아 기본값이 들어갈 사람 수 */
export function missingNtrpCount(setup: Pick<BracketSetup, 'players'>, meId: string | null): number {
    return guestRows(setup, meId).filter((p) => p.ntrp === undefined).length
}

/** 가져올 수 없는 까닭 — 한 줄씩(비면 가져올 수 있다). 매칭을 만들기 **전에** 본다(만든 뒤에 막히면 빈 매칭이 남는다) */
export function importBlockers(handoff: Handoff, choice: ImportChoice): string[] {
    const { setup, result } = handoff
    const blockers: string[] = []
    if (choice.meId !== null && !setup.players.some((p) => p.id === choice.meId)) blockers.push('「명단에서 나」를 다시 골라 주세요.')
    if (setup.players.length > BRACKET_MAX_PLAYERS) blockers.push(`명단은 ${BRACKET_MAX_PLAYERS}명까지 가져올 수 있습니다.`)
    const names = guestRows(setup, choice.meId).map((p) => cleanName(p.name))
    if (names.some((name) => name === '')) blockers.push('이름이 빈 사람이 있습니다. 대진표에서 이름을 채워 주세요.')
    if (names.some((name) => name.length > NAME_MAX)) blockers.push(`이름은 ${NAME_MAX}자까지 적을 수 있습니다.`)
    if (new Set(names).size !== names.length) blockers.push('같은 이름이 둘 이상 있습니다. 매칭은 이름으로 사람을 구별하니 대진표에서 다르게 고쳐 주세요.')
    if (missingNtrpCount(setup, choice.meId) > 0 && !(choice.fillNtrp >= 1 && choice.fillNtrp <= 7)) blockers.push('빈 NTRP에 넣을 값을 1.0~7.0으로 적어 주세요.')
    if (choice.withGames) {
        const games = result.rounds.flatMap((round) => round.games)
        if (games.length > BRACKET_MAX_GAMES) blockers.push(`대진은 ${BRACKET_MAX_GAMES}게임까지 가져올 수 있습니다.`)
        if (games.some((game) => gamePlayers(game).length !== seatCount(choice.matchType))) {
            blockers.push('대진의 자리 수와 종목이 맞지 않습니다. 단식 대진은 단식, 복식 대진은 복식으로만 가져올 수 있습니다.')
        }
    }
    return blockers
}

/** 서버로 보낼 계획 — 「나」는 비회원으로 만들지 않고 게임 자리에만 선다. 성별은 종목이 정하면 그 성별(남복 = 남 · 여복 = 여) */
export function planImport(handoff: Handoff, choice: ImportChoice): ImportPlan {
    const rows = guestRows(handoff.setup, choice.meId)
    const fixed = fixedGuestGender(choice.matchType)
    const guests = rows.map((p): ImportGuest => {
        const gender = fixed ?? p.gender
        return { name: cleanName(p.name), ntrp: p.ntrp ?? choice.fillNtrp, ...(gender ? { gender } : {}) }
    })
    const seat = new Map(rows.map((p, i) => [p.id, i]))
    const games = !choice.withGames ? [] : handoff.result.rounds.flatMap((round) => round.games)
        .map((game) => gamePlayers(game).map((id) => (id === choice.meId ? IMPORT_ME : seat.get(id) ?? Number.NaN)))
    return { guests, games }
}

const isIndex = (value: unknown, max: number) => typeof value === 'number' && Number.isInteger(value) && value >= IMPORT_ME && value < max

/**
 * 서버의 재검증 — 브라우저가 보낸 계획을 그대로 믿지 않는다(틀리면 이유, 맞으면 null).
 * 이름 1~20자 · 매칭 안에서 유일 · NTRP 1~7 · 40명 · 48게임 · 게임마다 종목의 자리 수 · 한 게임에 같은 사람이 두 번 서지 않는다.
 */
export function validateImportPlan(plan: ImportPlan, matchType: MatchType): string | null {
    if (!plan || !Array.isArray(plan.guests) || !Array.isArray(plan.games)) return '가져올 대진표를 읽지 못했습니다.'
    if (plan.guests.length > BRACKET_MAX_PLAYERS) return `명단은 ${BRACKET_MAX_PLAYERS}명까지 가져올 수 있습니다.`
    if (plan.games.length > BRACKET_MAX_GAMES) return `대진은 ${BRACKET_MAX_GAMES}게임까지 가져올 수 있습니다.`
    const names: string[] = []
    for (const guest of plan.guests) {
        if (!guest || typeof guest.name !== 'string' || typeof guest.ntrp !== 'number') return '가져올 대진표를 읽지 못했습니다.'
        const name = guest.name.trim()
        if (name.length < 1 || name.length > NAME_MAX) return `이름을 1~${NAME_MAX}자로 적어 주세요.`
        if (!(guest.ntrp >= 1 && guest.ntrp <= 7)) return 'NTRP는 1.0~7.0 사이로 적어 주세요.'
        if (guest.gender !== undefined && guest.gender !== 'male' && guest.gender !== 'female') return '가져올 대진표를 읽지 못했습니다.'
        names.push(name)
    }
    if (new Set(names).size !== names.length) return '같은 이름이 둘 이상 있습니다.'
    const seats = seatCount(matchType)
    for (const game of plan.games) {
        if (!Array.isArray(game) || game.length !== seats) return '대진의 자리 수와 종목이 맞지 않습니다.'
        if (game.some((value) => !isIndex(value, plan.guests.length)) || new Set(game).size !== game.length) return '가져올 대진표를 읽지 못했습니다.'
    }
    return null
}

/** 계획의 게임 → `save_match_games`의 줄(스코어 없는 예정 게임). 회원은 「나」 한 명 — 나머지는 비회원 스냅샷 */
export function planUpserts(plan: ImportPlan, viewerId: string, matchType: MatchType): BoardUpsert[] {
    const size = seatCount(matchType)
    return plan.games.map((game) => ({
        sets: [],
        players: game.map((value, i): GamePlayerInput => {
            const seat = seatOf(i, size)
            if (value === IMPORT_ME) return { ...seat, userId: viewerId }
            const guest = plan.guests[value]
            return { ...seat, name: guest.name.trim(), ntrp: guest.ntrp, ...(guest.gender ? { gender: guest.gender } : {}) }
        }),
    }))
}
