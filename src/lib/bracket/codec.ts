import { gamePlayers, withResting } from './rounds'
import { cleanSideName, cleanTitle, shownName, typed } from './text'
import {
    BRACKET_MAX_GAMES, BRACKET_MAX_PLAYERS, EMPTY_SETUP, NAME_MAX, SIDE_COUNT, TITLE_MAX, defaultSideNames,
    type BracketBasis, type BracketEvent, type BracketGame, type BracketGender, type BracketMode, type BracketPlayer, type BracketResult, type BracketSetup,
} from './types'

/**
 * 대진표 한 장을 **링크의 해시**에 담는다(`/bracket#b1.…`) — 서버에 저장하지 않고 단톡방으로 건넨다. 해시는 서버로 가지 않는다.
 *
 * **결과(게임 목록)까지 담는다.** 명단과 시드만 담으면 엔진을 고친 날부터 옛 링크가 다른 대진표를 보여 준다 —
 * 받은 사람은 엔진을 돌리지 않고 담긴 표를 그대로 본다.
 *
 * 모양(글자를 UTF-8 → base64url): `머리|제목|조 이름,…|선수,…|라운드;…`
 *   머리    방식.종목.면.1인당.기준.시드(36진)          r.d.2.4.n.1
 *   선수    이름~성별(m/f/-)조번호[NTRP×10]            홍길동~m030
 *   게임    코트 조(없으면 -) 팀1:팀2 — 선수는 번호 글자   1-01:23
 * 이름 · 제목은 구분자(`~ | ; ,`)를 쓰지 못한다(`text.ts`가 걷는다). JSON보다 절반쯤 짧다 — 링크가 대화창에 그대로 보인다.
 */
const VERSION = 'b1'
/** 이보다 긴 해시는 읽지 않는다 — 40명 · 48게임이 4천 자 안팎 */
export const SHARE_MAX_LENGTH = 6000

const MODE: Record<BracketMode, string> = { random: 'r', ntrp: 'n', group: 'g', interclub: 'i' }
const EVENT: Record<BracketEvent, string> = { doubles: 'd', mixed_doubles: 'x', men_doubles: 'm', women_doubles: 'w', singles: 's' }
const BASIS: Record<BracketBasis, string> = { ntrp: 'n', random: 'r' }
const GENDER: Record<BracketGender, string> = { male: 'm', female: 'f' }
/** 선수 번호 한 글자 — 62명까지 */
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'

const keyOf = <K extends string>(table: Record<K, string>, code: string) => (Object.keys(table) as K[]).find((key) => table[key] === code)
/** 값이 표의 열쇠 가운데 하나인가 — 로컬 저장에서 읽은 값의 검사 */
const oneOf = <K extends string>(table: Record<K, string>, value: unknown) => (Object.keys(table) as K[]).find((key) => key === value)
const intIn = (value: unknown, min: number, max: number): number | null =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null

function toBase64Url(text: string): string {
    let binary = ''
    for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte)
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(code: string): string | null {
    if (!/^[A-Za-z0-9_-]+$/.test(code)) return null
    try {
        const padded = code.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(code.length / 4) * 4, '=')
        return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(padded), (c) => c.charCodeAt(0)))
    } catch {
        return null
    }
}

/** 대진표 링크의 해시인가 — 그 밖의 해시(`#bracket-faq` 같은 절)는 건드리지 않는다 */
export const isShareHash = (hash: string) => /^#?b\d+\./.test(hash)

/** 설정 + 결과 → 해시에 붙일 글자(`#` 없이) */
export function encodeShare(setup: BracketSetup, result: Pick<BracketResult, 'rounds'>): string {
    const index = new Map(setup.players.map((p, i) => [p.id, DIGITS[i]]))
    const team = (ids: readonly string[]) => ids.map((id) => index.get(id) ?? '').join('')
    const head = [MODE[setup.mode], EVENT[setup.event], setup.courts, setup.perPlayer, BASIS[setup.basis], setup.seed.toString(36)].join('.')
    const players = setup.players.map((p) => `${shownName(p.name)}~${p.gender ? GENDER[p.gender] : '-'}${p.side}${p.ntrp === undefined ? '' : String(Math.round(p.ntrp * 10)).padStart(2, '0')}`)
    const rounds = result.rounds.map((round) => round.games.map((g) => `${g.court}${g.side ?? '-'}${team(g.team1)}:${team(g.team2)}`).join(','))
    const payload = [head, cleanTitle(setup.title), setup.sideNames.map(cleanSideName).join(','), players.join(','), rounds.join(';')].join('|')
    return `${VERSION}.${toBase64Url(payload)}`
}

function decodePlayer(token: string, i: number): BracketPlayer | null {
    const cut = token.lastIndexOf('~')
    const meta = /^([mf-])(\d)(\d{2})?$/.exec(token.slice(cut + 1))
    if (cut < 1 || !meta) return null
    const name = shownName(token.slice(0, cut))
    const side = Number(meta[2])
    const ntrp = meta[3] === undefined ? undefined : Number(meta[3]) / 10
    if (side >= SIDE_COUNT || (ntrp !== undefined && (ntrp < 1 || ntrp > 7))) return null
    return { id: `p${i + 1}`, name, gender: keyOf(GENDER, meta[1]), ntrp, side }
}

function decodeGame(token: string, players: readonly BracketPlayer[]): BracketGame | null {
    const m = /^([1-9])([0-9-])([0-9a-zA-Z]{1,2}):([0-9a-zA-Z]{1,2})$/.exec(token)
    if (!m || m[3].length !== m[4].length) return null
    const ids = (code: string) => [...code].map((ch) => players[DIGITS.indexOf(ch)]?.id)
    const [team1, team2] = [ids(m[3]), ids(m[4])]
    if ([...team1, ...team2].some((id) => id === undefined)) return null
    const game: BracketGame = { court: Number(m[1]), team1: team1 as string[], team2: team2 as string[] }
    return m[2] === '-' ? game : { ...game, side: Number(m[2]) }
}

/** 해시(`#b1.…` 또는 `b1.…`) → 설정 + 결과. 읽지 못하면 null — 손상 · 너무 긺 · 모르는 판 · 범위 밖 값 */
export function decodeShare(hash: string): { setup: BracketSetup; result: BracketResult } | null {
    const code = hash.replace(/^#/, '')
    if (!code.startsWith(`${VERSION}.`) || code.length > SHARE_MAX_LENGTH) return null
    const parts = fromBase64Url(code.slice(VERSION.length + 1))?.split('|')
    if (parts?.length !== 5) return null
    const [head, title, sides, roster, games] = parts
    const fields = head.split('.')
    const mode = keyOf(MODE, fields[0])
    const event = keyOf(EVENT, fields[1])
    const basis = keyOf(BASIS, fields[4])
    const courts = intIn(Number(fields[2]), 1, 4)
    const perPlayer = intIn(Number(fields[3]), 1, 8)
    const seed = /^[0-9a-z]{1,7}$/.test(fields[5] ?? '') ? parseInt(fields[5], 36) : null
    if (fields.length !== 6 || !mode || !event || !basis || courts === null || perPlayer === null || seed === null) return null

    const tokens = roster.split(',')
    if (tokens.length > BRACKET_MAX_PLAYERS) return null
    const players = tokens.map(decodePlayer)
    if (players.some((p) => p === null)) return null
    const list = players as BracketPlayer[]

    const names = sides.split(',').map(cleanSideName)
    // 한 칸만 비어도 다른 칸의 이름은 지킨다(전에는 둘 다 기본 이름으로 돌아갔다)
    const sideNames = names.length === SIDE_COUNT ? names.map((name, i) => name || defaultSideNames(mode)[i]) : defaultSideNames(mode)

    const rounds = games === '' ? [] : games.split(';').map((round) => round.split(',').map((token) => decodeGame(token, list)))
    if (rounds.flat().length > BRACKET_MAX_GAMES || rounds.flat().some((g) => g === null)) return null
    const decoded = rounds as BracketGame[][]
    // 한 라운드에 같은 사람이 두 번 설 수 없다
    if (decoded.some((round) => new Set(round.flatMap(gamePlayers)).size !== round.flatMap(gamePlayers).length)) return null

    const setup: BracketSetup = { mode, event, courts, perPlayer, seed, basis, title: cleanTitle(title), sideNames, players: list }
    const playing = new Set(decoded.flat().map((g) => g.side))
    const participants = list.filter((p) => (mode === 'group' ? playing.has(p.side) : true)).map((p) => p.id)
    return { setup, result: { rounds: withResting(decoded, participants), warnings: [] } }
}

/** 로컬 저장의 글자 → 설정. 모양이 어긋난 값(옛 판 · 손댄 값)은 버린다 */
export function parseDraft(text: string | null): BracketSetup | null {
    if (!text) return null
    try {
        const raw = JSON.parse(text) as Partial<BracketSetup> | null
        if (!raw || typeof raw !== 'object' || !Array.isArray(raw.players) || !Array.isArray(raw.sideNames)) return null
        const mode = oneOf(MODE, raw.mode)
        const event = oneOf(EVENT, raw.event)
        const basis = oneOf(BASIS, raw.basis)
        const courts = intIn(raw.courts, 1, 4)
        const perPlayer = intIn(raw.perPlayer, 1, 8)
        const seed = intIn(raw.seed, 0, 2 ** 31)
        if (!mode || !event || !basis || courts === null || perPlayer === null || seed === null) return null
        const seen = new Set<string>()
        const players = raw.players.slice(0, BRACKET_MAX_PLAYERS).flatMap((p: Partial<BracketPlayer> | null): BracketPlayer[] => {
            if (!p || typeof p.id !== 'string' || typeof p.name !== 'string' || seen.has(p.id)) return []
            seen.add(p.id)
            const ntrp = typeof p.ntrp === 'number' && p.ntrp >= 1 && p.ntrp <= 7 ? p.ntrp : undefined
            const gender = p.gender === 'male' || p.gender === 'female' ? p.gender : undefined
            return [{ id: p.id, name: typed(p.name, NAME_MAX), gender, ntrp, side: intIn(p.side, 0, SIDE_COUNT - 1) ?? 0 }]
        })
        const names = raw.sideNames.map((name) => (typeof name === 'string' ? cleanSideName(name) : ''))
        const sideNames = names.length === SIDE_COUNT ? names.map((name, i) => name || defaultSideNames(mode)[i]) : defaultSideNames(mode)
        return { ...EMPTY_SETUP, mode, event, basis, courts, perPlayer, seed, title: typeof raw.title === 'string' ? typed(raw.title, TITLE_MAX) : '', sideNames, players }
    } catch {
        return null
    }
}
