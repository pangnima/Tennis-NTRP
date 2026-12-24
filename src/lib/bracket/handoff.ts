import { decodeShare, encodeShare } from './codec'
import { cleanName } from './text'
import type { BracketResult, BracketSetup } from './types'

/**
 * 대진표를 **매칭 만들기로 건네는 꾸러미** — 순수 규칙(vitest). 저장소에 넣고 꺼내는 일은 `handoff-store.ts`가 한다.
 *
 * 작성기는 서버에 아무것도 보내지 않는다. [이 대진표로 매칭 만들기]를 누르면 지금의 명단과 대진을 **이 기기의 저장소**에 잠깐 두고
 * 매칭 만들기(`BRACKET_IMPORT_PATH`)로 간다 — 로그인하지 않은 사람은 프록시가 로그인 화면으로 보냈다가 그 주소로 되돌린다(`next`).
 * 주소의 해시(`#b1.…`)는 서버로 가지 않아 로그인 왕복에서 사라지므로 저장소가 든다. 서버에 저장되는 것은 사용자가 [매칭 만들기]를 누를 때뿐이다.
 *
 * 꾸러미의 속은 **공유 링크와 같은 글자**(`codec.ts`의 `b1.…`)다 — 길이 · 범위 · 구조 검사를 그 해독기가 이미 한다. 새 직렬화를 만들지 않는다.
 */

/** 가져오기가 열리는 주소 — 로그인 화면의 `next`도 이 글자와 그대로 같을 때만 안내를 보인다 */
export const BRACKET_IMPORT_PATH = '/matches/new?from=bracket'
/** `?from=`의 값 */
export const BRACKET_IMPORT_FROM = 'bracket'
/** 꾸러미가 사는 시간 — 지나면 읽지 않고 지운다 */
export const HANDOFF_TTL_MS = 30 * 60_000

const VERSION = 1

export type Handoff = { setup: BracketSetup; result: BracketResult }

/** 명단 + 대진 → 저장소에 둘 글자 */
export function packHandoff(setup: BracketSetup, result: Pick<BracketResult, 'rounds'>, now: number): string {
    return JSON.stringify({ v: VERSION, at: now, code: encodeShare(setup, result) })
}

/**
 * 저장소의 글자 → 명단 + 대진. 읽지 못하면 null — 없음 · 손상된 JSON · 모르는 판 · **30분이 지남** · 시계보다 앞선 시각 · 손상된 대진표.
 * 시각은 넣은 기기의 것이라 뒤로 갈 일이 없다 — 앞선 값은 손댄 값으로 본다.
 */
export function readHandoff(text: string | null, now: number): Handoff | null {
    if (!text) return null
    try {
        const raw = JSON.parse(text) as { v?: unknown; at?: unknown; code?: unknown } | null
        if (!raw || typeof raw !== 'object' || raw.v !== VERSION || typeof raw.at !== 'number' || typeof raw.code !== 'string') return null
        const age = now - raw.at
        if (!Number.isFinite(age) || age < 0 || age >= HANDOFF_TTL_MS) return null
        return decodeShare(raw.code)
    } catch {
        return null
    }
}

/**
 * 매칭으로 넘길 수 없는 까닭 — 한 줄씩(비면 넘길 수 있다). **고칠 수 있는 곳에서 먼저 말한다**(작성기) — 매칭의 비회원은 이름이 곧 열쇠라
 * 빈 이름 · 같은 이름을 받지 않는다(`match_guests` — 1~20자 · 매칭 안에서 유일). 대진표는 둘 다 경고만 하고 그린다.
 */
export function handoffBlockers(setup: Pick<BracketSetup, 'players'>, result: Pick<BracketResult, 'rounds'>): string[] {
    if (result.rounds.length === 0) return ['대진표를 먼저 만들어 주세요.']
    const names = setup.players.map((p) => cleanName(p.name))
    const blockers: string[] = []
    const blank = names.filter((name) => name === '').length
    if (blank > 0) blockers.push(`이름이 빈 사람이 ${blank}명 있습니다. 이름을 채워야 매칭으로 가져올 수 있습니다.`)
    const seen = new Set<string>()
    const repeated = new Set<string>()
    for (const name of names) {
        if (name === '') continue
        if (seen.has(name)) repeated.add(name)
        seen.add(name)
    }
    if (repeated.size > 0) {
        blockers.push(`같은 이름이 둘 이상 있습니다(「${[...repeated].slice(0, 3).join('」 · 「')}」). 매칭은 이름으로 사람을 구별하니 다르게 고쳐 주세요.`)
    }
    return blockers
}
