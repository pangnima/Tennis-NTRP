/**
 * 매칭 게임 보드 — 대진표 + 스코어를 한 장에서 고치는 폼의 순수 규칙(vitest).
 *
 * 한 줄 = 한 게임. 자리(slots)는 절대 좌표 순서다: 복식 [팀1 slot1, 팀1 slot2, 팀2 slot1, 팀2 slot2], 단식 [팀1, 팀2].
 * 자리에는 선수 풀의 키가 들어간다(회원 = userId, 비회원 = `guest:이름`). 점수 칸이 전부 비면 「예정」 게임이다.
 * **복식 팀의 첫 자리 = 포(듀스), 둘째 자리 = 백(애드)** — 스코어를 저장할 때 세트마다 `t1Ad = t2Ad = 2`(둘째 slot)로 남겨
 * 통계의 코트 사이드 집계가 읽는다. 다른 경로(상세 수정의 토글)로 `Ad = 1`이 저장된 게임은 읽을 때 두 자리를 바꿔 그린다.
 * 저장은 바뀐 줄만 보낸다(`diffBoard`) — 같은 매칭을 두 사람이 고쳐도 서로 다른 게임이면 둘 다 남는다.
 */
import { seatCount, type GamePlayerInput } from '@/lib/games/input'
import type { LineupGame } from '@/lib/games/lineup'
import type { Game, GameSet, MatchType } from '@/types'

export type PoolPlayer = {
    key: string
    userId?: string
    name: string
    ntrp?: number
    personalNtrp?: number
    statsHidden?: boolean
    hand?: 'right' | 'left'
    gender?: 'male' | 'female'
    isMember: boolean
    /** 탈퇴한 회원 — 게임에 남은 좌석(이름은 가린 스냅샷). 보기 모드에서 이름 옆에 탈퇴 배지 */
    deleted?: boolean
}

export type ScorePair = { t1: string; t2: string }

export type BoardRow = {
    /** 화면 키 — 저장된 게임은 게임 id, 새 줄은 임시 키 */
    key: string
    /** 저장된 게임 id */
    id?: string
    /** 낙관적 동시성 — 읽었을 때의 `coalesce(updated_at, created_at)`. 다르면 DB가 `game_conflict`로 거절 */
    version?: string
    slots: (string | null)[]
    /** 스코어 하나(한 게임 = 스코어 하나, 0105) — 두 칸이 다 비면 「예정」 게임 */
    score: ScorePair
    /** 예전 상세 수정 화면에서 남긴 메모 — 보드는 받지 않고 보기 모드에서 보여만 준다 */
    memo?: string
}

export type BoardUpsert = { id?: string; version?: string; players: GamePlayerInput[]; sets: GameSet[] }
export type BoardDiff = { upserts: BoardUpsert[]; deletes: string[] }

export const guestKey = (name: string) => `guest:${name.trim()}`

/**
 * 비회원을 넣을 때 종목이 정하는 성별 — 남복 = 남, 여복 = 여(고를 수 없다). 단식·혼복은 null(고른다).
 * 화면 규칙이다: 회원은 막지 않으므로 DB도 종목과 성별을 맞춰 보지 않는다(0107).
 */
export function fixedGuestGender(matchType: MatchType): 'male' | 'female' | null {
    return matchType === 'men_doubles' ? 'male' : matchType === 'women_doubles' ? 'female' : null
}
const EMPTY_PAIR: ScorePair = { t1: '', t2: '' }

/** 자리 index → (팀, slot) */
export function seatOf(index: number, size: number): { team: 1 | 2; slot: 1 | 2 } {
    const half = size / 2
    return { team: index < half ? 1 : 2, slot: index % half === 0 ? 1 : 2 }
}

/** 저장된 게임과 매칭 명단(회원 + 명단의 비회원, 0108) → 선수 풀(명단 + 이 매칭 게임에만 남은 사람) + 줄 */
export function fromGames(games: Game[], members: PoolPlayer[], matchType: MatchType): { pool: PoolPlayer[]; rows: BoardRow[] } {
    const pool = [...members]
    const seen = new Set(pool.map((p) => p.key))
    const size = seatCount(matchType)
    const rows = games.map((g): BoardRow => {
        const slots: (string | null)[] = Array(size).fill(null)
        for (const p of g.players) {
            const key = p.userId ?? guestKey(p.name)
            if (!seen.has(key)) {
                seen.add(key)
                pool.push({ key, userId: p.userId, name: p.name, ntrp: p.ntrp, hand: p.hand, gender: p.gender, isMember: !!p.userId, ...(p.deleted ? { deleted: true } : {}) })
            }
            const index = (p.team - 1) * (size / 2) + (p.slot - 1)
            if (index < size) slots[index] = key
        }
        // 첫 slot이 애드(백)로 저장된 팀은 두 자리를 바꿔 「둘째 자리 = 백」 규칙에 맞춘다
        if (size === 4 && g.sets[0]?.t1Ad === 1) [slots[0], slots[1]] = [slots[1], slots[0]]
        if (size === 4 && g.sets[0]?.t2Ad === 1) [slots[2], slots[3]] = [slots[3], slots[2]]
        const set = g.sets[0]
        const score = set ? { t1: String(set.t1), t2: String(set.t2) } : { ...EMPTY_PAIR }
        return { key: g.id, id: g.id, version: g.updatedAt ?? g.createdAt, slots, score, memo: g.notes }
    })
    return { pool, rows }
}

/** 첫 그림의 새 줄 key — 서버와 브라우저가 같은 글자를 그려야 한다(hydration, 12-15 `/record`) */
export const FIRST_ROW_KEY = 'new-first'

let seq = 0
/**
 * 새 줄 — 자리도 스코어도 비어 있다.
 * key는 순번(`new-1`…) — 사용자가 더한 줄(브라우저에서만 생긴다)용이다. **서버도 그리는 첫 줄은 `FIRST_ROW_KEY`를 넘긴다**
 * (예전 `Date.now()` key는 서버·브라우저가 달라 hydration이 어긋났다). 순번은 `new-first`와 겹치지 않는다.
 */
export function emptyRow(size: number, slots: (string | null)[] = Array(size).fill(null), key?: string): BoardRow {
    if (key) return { key, slots, score: { ...EMPTY_PAIR } }
    seq += 1
    return { key: `new-${seq}`, slots, score: { ...EMPTY_PAIR } }
}

/** 자리를 바꾼다 — 같은 게임의 다른 자리에 있던 사람을 고르면 두 자리를 맞바꾼다 */
export function setSlot(rows: BoardRow[], rowKey: string, index: number, playerKey: string | null): BoardRow[] {
    return rows.map((r) => {
        if (r.key !== rowKey) return r
        const slots = [...r.slots]
        const other = playerKey ? slots.indexOf(playerKey) : -1
        if (other >= 0 && other !== index) slots[other] = slots[index]
        slots[index] = playerKey
        return { ...r, slots }
    })
}

/** 복식 팀의 포/백을 맞바꾼다([⇄]) */
export function swapTeam(rows: BoardRow[], rowKey: string, team: 1 | 2): BoardRow[] {
    return rows.map((r) => {
        if (r.key !== rowKey || r.slots.length !== 4) return r
        const slots = [...r.slots]
        const i = team === 1 ? 0 : 2
        ;[slots[i], slots[i + 1]] = [slots[i + 1], slots[i]]
        return { ...r, slots }
    })
}

/** 점수 칸 — 숫자만, 두 자리까지 */
export function setScore(rows: BoardRow[], rowKey: string, side: 't1' | 't2', value: string): BoardRow[] {
    const clean = value.replace(/\D/g, '').slice(0, 2)
    return rows.map((r) => (r.key === rowKey ? { ...r, score: { ...r.score, [side]: clean } } : r))
}

export const isPlanned = (row: BoardRow) => row.score.t1 === '' && row.score.t2 === ''

/**
 * 점수 칸을 다 적었나 — 코트 모드(「게임 기록하기」의 매칭 기록 화면)가 팀1 칸에서 팀2 칸으로 **저절로 넘어가는** 기준.
 * 아이폰의 숫자 키패드에는 Enter(다음) 키가 없어 손으로 옮겨야 했다(12-23 오너 결정).
 *   · 2~9 한 글자 = 다 적었다 · 두 글자 = 다 적었다(칸은 두 자리까지)
 *   · 0·1 한 글자 = 기다린다 — 타이브레이크(10 이상)의 첫 글자일 수 있다. 0 · 1로 끝난 점수는 손으로(또는 Enter로) 넘긴다
 */
export function scoreEntryDone(value: string): boolean {
    const clean = value.replace(/\D/g, '').slice(0, 2)
    return clean.length === 2 || /^[2-9]$/.test(clean)
}

/** 스코어의 이긴 팀 — 칸이 비었거나 같으면 null */
export function setWinner(s: ScorePair): 1 | 2 | null {
    if (s.t1 === '' || s.t2 === '') return null
    const a = Number(s.t1)
    const b = Number(s.t2)
    return a === b ? null : a > b ? 1 : 2
}

/** 줄의 이긴 팀 — 보기 모드의 이름 강조가 읽는다(예정·무승부는 null) */
export const rowWinner = (row: BoardRow): 1 | 2 | null => setWinner(row.score)

/**
 * 자동 대진표 적용 — **점수가 들어간 줄은 그대로 두고** 점수 없는 줄만 새 대진으로 바꾼다.
 * 지워진 저장 줄은 `diffBoard`가 삭제로 보낸다.
 */
export function applyLineup(rows: BoardRow[], games: LineupGame[], size: number): BoardRow[] {
    const kept = rows.filter((r) => !isPlanned(r))
    const fresh = games.map((g) => emptyRow(size, [...g.team1, ...g.team2].map((p) => p.key)))
    return [...kept, ...fresh]
}

/**
 * 줄 하나의 검증 — 이유를 돌려준다(없으면 null). 게임 번호는 붙이지 않는다(줄 아래에 그대로 보여 준다).
 * **회원이 있는지는 여기서 보지 않는다**(0149, 오너 결정 12-24) — 매칭 게임은 비회원끼리도 저장된다(명단의 비회원이 나중에 가입해
 * 그 자리를 이어받는다). 직접 기록만 회원 한 명을 요구한다 — 그 폼이 `memberMissing`을 따로 부른다.
 */
export function validateRow(r: BoardRow): string | null {
    if (r.slots.some((s) => !s)) return '선수 자리를 모두 채워 주세요.'
    if (new Set(r.slots).size !== r.slots.length) return '같은 사람이 두 자리에 있습니다.'
    if (isPlanned(r)) return null
    const s = r.score
    if (s.t1 === '' || s.t2 === '') return '스코어를 양쪽 다 넣거나 둘 다 비워 주세요.'
    // 「00」도 0이다 — 글자로 비교하면 「00:0」이 통과해 서버가 뜻 모를 오류로 거절했다(12-24)
    if (Number(s.t1) === 0 && Number(s.t2) === 0) return '0:0은 기록할 수 없습니다.'
    return null
}

/** 직접 기록의 줄에 회원이 없다 — 그 까닭(있으면 null). 매칭 보드는 부르지 않는다(DB `record_game`의 `no_member_player` 거울) */
export function memberMissing(r: BoardRow, pool: PoolPlayer[]): string | null {
    return r.slots.some((s) => pool.find((p) => p.key === s)?.isMember) ? null : '회원이 한 명은 있어야 합니다.'
}

/** 저장 전 검증 — 처음 걸린 줄의 이유 하나를 「N게임: 이유」로 돌려준다(없으면 null) */
export function validateBoard(rows: BoardRow[]): string | null {
    for (const [i, r] of rows.entries()) {
        const reason = validateRow(r)
        if (reason) return `${i + 1}게임: ${reason}`
    }
    return null
}

/** 줄 → 저장할 `sets`(길이 0 = 예정 · 1). 복식은 「둘째 자리 = 백(애드)」을 남긴다(t1Ad = t2Ad = 2) */
function toSets(row: BoardRow): GameSet[] {
    if (isPlanned(row)) return []
    const doubles = row.slots.length === 4
    const set = { t1: Number(row.score.t1), t2: Number(row.score.t2) }
    return [doubles ? { ...set, t1Ad: 2, t2Ad: 2 } : set]
}

function toPlayers(row: BoardRow, byKey: Map<string, PoolPlayer>): GamePlayerInput[] {
    return row.slots.map((key, i) => {
        const p = byKey.get(key as string)
        const seat = seatOf(i, row.slots.length)
        if (p?.userId) return { ...seat, userId: p.userId }
        return { ...seat, name: p?.name ?? '', ntrp: p?.ntrp, hand: p?.hand, gender: p?.gender }
    })
}

const sameRow = (a: BoardRow, b: BoardRow) => a.slots.join() === b.slots.join() && a.score.t1 === b.score.t1 && a.score.t2 === b.score.t2
const savedOf = (loaded: BoardRow[], row: BoardRow) => (row.id ? loaded.find((r) => r.id === row.id) : undefined)

/** 저장할 것이 있는 줄 — 새 줄이거나, 읽은 값과 자리·점수가 다르다 */
export function isRowDirty(loaded: BoardRow[], row: BoardRow): boolean {
    const prev = savedOf(loaded, row)
    return !prev || !sameRow(prev, row)
}

/** 줄 하나의 저장 내용 */
export function rowUpsert(row: BoardRow, pool: PoolPlayer[]): BoardUpsert {
    return { id: row.id, version: row.version, players: toPlayers(row, new Map(pool.map((p) => [p.key, p]))), sets: toSets(row) }
}

/** 읽은 상태와 지금 상태의 차이 — 바뀐 줄만 upsert(줄 순서대로), 사라진 저장 줄은 delete */
export function diffBoard(loaded: BoardRow[], current: BoardRow[], pool: PoolPlayer[]): BoardDiff {
    const upserts = current.filter((r) => isRowDirty(loaded, r)).map((r) => rowUpsert(r, pool))
    const alive = new Set(current.flatMap((r) => (r.id ? [r.id] : [])))
    const deletes = loaded.flatMap((r) => (r.id && !alive.has(r.id) ? [r.id] : []))
    return { upserts, deletes }
}

export type RowMode = 'view' | 'score' | 'edit'

/**
 * 줄의 모양 — 셋이다.
 *   · **보기**(`view`): 스코어가 저장된 게임 — 이름·점수 글자 + [수정]
 *   · **점수**(`score`): 저장된 **예정** 게임 — 선수는 글자, **점수 칸만** 열려 있다. 코트에서 끝나자마자 점수만 넣으면 되고,
 *     대진을 읽을 수 있다(내 이름 강조가 선다 — 선택칸으로 열어 두던 때는 내 자리가 보이지 않았다, 11-27 피드백)
 *   · **편집**(`edit`): 새 줄 · [수정]을 누른 줄 · 자리가 저장된 값과 달라진 줄(자동 대진표가 방금 바꾼 예정 게임) — 선택칸 + 점수 칸
 * 점수를 넣는 중인 예정 게임은 자리가 그대로라 `score`에 머문다(선택칸으로 바뀌지 않는다).
 */
export function rowMode(row: BoardRow, loaded: BoardRow[], editing: ReadonlySet<string>): RowMode {
    const prev = savedOf(loaded, row)
    if (!prev || editing.has(row.key) || prev.slots.join() !== row.slots.join()) return 'edit'
    if (isPlanned(prev)) return 'score'
    return isRowDirty(loaded, row) ? 'edit' : 'view'
}

/** 보드의 상태 — 읽어 온 기준(loaded, 저장된 게임만)과 고치는 줄(rows) */
export type BoardState = { loaded: BoardRow[]; rows: BoardRow[] }
export type SavedRef = { id: string; version: string }

/**
 * 저장 성공을 반영한다 — 저장한 줄(`keys`, upsert 순서)은 서버가 돌려준 id·version을 받고 기준도 그 값이 된다,
 * 지운 게임은 기준에서 빠진다. **저장하지 않은 다른 줄은 손대지 않는다**(게임별 저장).
 *
 * **새 줄이 게임이 되면 저장 안 된 새 줄들 위로 옮긴다**(마지막 저장된 줄 바로 다음 — 12-15 E2E M2d): 새 줄 셋 가운데 셋째만 저장하면
 * 화면은 「3게임」인데 새로 그리면 게임은 `created_at` 순이라 「1게임」이 되어 번호가 달라졌다. 새로 그린 순서와 같게 미리 맞춘다.
 *
 * **기준이 되는 값은 「보낸 줄」이다**(`sent`, 12-24) — 응답을 기다리는 동안 같은 줄을 또 고치면(6:4 → 6:3) 화면의 줄로 기준을 만들던 때는
 * 6:3이 저장된 것처럼 보기 모드가 됐다(DB는 6:4). 보낸 뒤 달라진 줄은 「저장하지 않은 변경」으로 남는다.
 */
export function applySaved(state: BoardState, keys: string[], saved: SavedRef[], deletes: string[] = [], sent: BoardRow[] = []): BoardState {
    const sentByKey = new Map(sent.map((r) => [r.key, r]))
    const refs = new Map(keys.flatMap((k, i) => (saved[i] ? [[k, saved[i]] as const] : [])))
    const savedIds = new Set([...refs.values()].map((s) => s.id))
    const born: BoardRow[] = []
    const rest: BoardRow[] = []
    for (const r of state.rows) {
        const ref = refs.get(r.key)
        if (ref) (r.id ? rest : born).push({ ...r, id: ref.id, version: ref.version })
        // 새로 그린 목록이 먼저 도착해 같은 게임이 끝에 붙어 있으면 뺀다(저장한 줄이 그 게임이다)
        else if (!(r.id && savedIds.has(r.id))) rest.push(r)
    }
    let after = 0
    rest.forEach((r, i) => {
        if (r.id) after = i + 1
    })
    const rows = [...rest.slice(0, after), ...born, ...rest.slice(after)]
    const gone = new Set([...deletes, ...savedIds])
    const loaded = [
        ...state.loaded.filter((r) => !r.id || !gone.has(r.id)),
        ...rows.filter((r) => refs.has(r.key)).map((r) => ({ ...(sentByKey.get(r.key) ?? r), key: r.key, id: r.id, version: r.version })),
    ]
    return { loaded, rows }
}

/**
 * 서버에서 새 게임 목록이 왔을 때(저장 뒤 새로 그리기·다른 참가자의 저장) 병합한다.
 *   · 고치는 중이 아닌 저장 줄 → 서버 값으로(지워졌으면 뺀다)
 *   · 고치는 중인 줄(바뀐 줄·`keep`) → 그대로. version은 읽었던 값이라 남이 먼저 고쳤으면 저장할 때 `game_conflict`로 알려 준다.
 *     서버에서 지워진 게임을 고치던 중이면 새 줄로 남긴다(저장하면 다시 만든다)
 *   · 새 줄 → 그대로 · 서버에 새로 생긴 게임 → 끝에 붙인다 · 내가 지우려고 뺀(아직 저장 안 한) 게임 → 다시 넣지 않는다
 *   · `take`(줄 키) → 고치던 중이어도 **서버 값으로** — 저장이 충돌한 줄(`staleKeys`)이다. 지키면 같은 충돌이 되풀이된다
 */
export function syncBoard(state: BoardState, next: BoardRow[], keep: ReadonlySet<string> = new Set(), take: ReadonlySet<string> = new Set()): BoardState {
    const server = new Map(next.map((r) => [r.id as string, r]))
    const known = new Set(state.loaded.map((r) => r.id))
    const shown = new Set(state.rows.map((r) => r.id))
    const rows = state.rows.flatMap((r): BoardRow[] => {
        if (!r.id) return [r]
        const fresh = server.get(r.id)
        const busy = !take.has(r.key) && (keep.has(r.key) || isRowDirty(state.loaded, r))
        if (busy) return fresh ? [r] : [{ ...r, id: undefined, version: undefined }]
        return fresh ? [{ ...fresh, key: r.key }] : []
    })
    const added = next.filter((r) => !shown.has(r.id) && !known.has(r.id))
    return { loaded: next, rows: [...rows, ...added] }
}

/**
 * 저장이 충돌한 뒤 서버의 새 목록에서 — **남이 먼저 고친 줄**(같은 게임인데 version이 달라졌다)의 키.
 * 이 줄들은 내 입력을 버리고 서버 값으로 바꾼다(`syncBoard`의 `take`). 다른 줄의 입력은 그대로 남는다.
 */
export function staleKeys(rows: BoardRow[], next: BoardRow[]): string[] {
    const versions = new Map(next.map((r) => [r.id as string, r.version]))
    return rows.filter((r) => r.id && versions.has(r.id) && versions.get(r.id) !== r.version).map((r) => r.key)
}

/** 이 게임에 내가 있나 — 보드가 내 게임 줄을 강조한다(회원 = userId, 초대 화면의 비회원 = `guest:이름`) */
export function isMine(row: BoardRow, meKey: string | null | undefined): boolean {
    return meKey != null && row.slots.includes(meKey)
}

/** 「내 게임 N」 */
export function countMine(rows: BoardRow[], meKey: string | null | undefined): number {
    return rows.filter((r) => isMine(r, meKey)).length
}

/**
 * 다음에 적을 게임 — 스코어 없는 줄 중 **내가 든 첫 줄**, 없으면 스코어 없는 첫 줄. 다 적었으면 null.
 * 「게임 기록하기」의 매칭 기록 화면이 이 줄로 스크롤한다(코트가 둘이면 첫 예정 게임이 남의 게임일 수 있다).
 */
export function nextRowKey(rows: BoardRow[], meKey: string | null | undefined): string | null {
    const planned = rows.filter(isPlanned)
    return (planned.find((r) => isMine(r, meKey)) ?? planned[0])?.key ?? null
}

type RosterMember = Pick<PoolPlayer, 'name' | 'ntrp' | 'personalNtrp' | 'statsHidden' | 'gender'> & { id: string; dominantHand?: 'right' | 'left'; deleted: boolean }
type RosterGuest = Pick<PoolPlayer, 'name' | 'ntrp' | 'hand' | 'gender'>

/**
 * 매칭 명단 → 보드의 선수 풀(회원 + 명단의 비회원, 0108). 탈퇴한 회원은 새 대진에 넣지 않는다
 * (이미 게임에 있으면 `fromGames`가 게임에서 읽어 둔다). 매칭 상세와 「게임 기록하기」의 매칭 기록 화면이 같이 쓴다.
 */
export function rosterPool(members: RosterMember[], guests: RosterGuest[]): PoolPlayer[] {
    return [
        ...members.filter((m) => !m.deleted).map((m): PoolPlayer => ({
            key: m.id, userId: m.id, name: m.name, ntrp: m.ntrp, personalNtrp: m.personalNtrp, statsHidden: m.statsHidden,
            hand: m.dominantHand, gender: m.gender, isMember: true,
        })),
        ...guests.map((g): PoolPlayer => ({ key: guestKey(g.name), name: g.name, ntrp: g.ntrp, hand: g.hand, gender: g.gender, isMember: false })),
    ]
}

/**
 * 서버의 새 선수 풀(명단 + 저장된 게임의 선수)과 화면의 풀을 합친다(0108).
 * 기준은 서버다 — 명단에서 빠진 사람은 풀에서도 빠진다. 다만 **지금 줄이 쓰고 있는 사람**은 남긴다(고치던 자리가 비어 보이지 않게).
 */
export function mergePool(prev: PoolPlayer[], next: PoolPlayer[], rows: BoardRow[]): PoolPlayer[] {
    const known = new Set(next.map((p) => p.key))
    const used = new Set(rows.flatMap((r) => r.slots.filter((k): k is string => k != null)))
    return [...next, ...prev.filter((p) => !known.has(p.key) && used.has(p.key))]
}
