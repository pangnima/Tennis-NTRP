import { toLineupPlayers, type LineupPlayer } from '@/lib/games/lineup'
import type { MatchType } from '@/types'

import {
    BRACKET_MAX_GAMES, EVENT_LABEL, isSided,
    type BracketBasis, type BracketEvent, type BracketGender, type BracketMode, type BracketPlayer, type BracketSetup,
} from './types'

/** 무작위에서 모두에게 주는 같은 NTRP — 값이 같으면 엔진의 실력 항이 0이 되어 출전 편차 · 반복 회피 · 포/백만 남는다 */
const FLAT_NTRP = 3

/**
 * 종목 → 엔진의 종목. **「복식」은 남복 엔진을 돈다** — 전원을 같은 성별로 넘기면 성별 벌점이 0이라 성별을 묻지 않는 복식이 된다.
 * 엔진(`lib/games/lineup-core.ts`)은 고치지 않는다.
 */
export function engineType(event: BracketEvent): MatchType {
    return event === 'doubles' ? 'men_doubles' : event
}

/** 한 게임의 자리 수 */
export const seatSize = (event: BracketEvent): 2 | 4 => (event === 'singles' ? 2 : 4)
/** 한 팀의 사람 수 */
export const teamSize = (event: BracketEvent): 1 | 2 => (event === 'singles' ? 1 : 2)
/** 성별을 받는 종목 — 혼복뿐이다(남복 · 여복은 종목이 성별이고, 복식 · 단식은 묻지 않는다) */
export const usesGender = (event: BracketEvent) => event === 'mixed_doubles'

/** NTRP 칸을 보이는 방식 — 무작위만 쓰지 않는다(조별 · 교류전은 [자동으로 나누기]가 읽는다). 숨겨도 적어 둔 값은 남는다 */
export const usesNtrp = (mode: BracketMode) => mode !== 'random'

/** 엔진에 넘기는 성별 — 종목이 정하면 그 성별, 혼복은 적은 값, 단식은 없음 */
function engineGender(player: BracketPlayer, event: BracketEvent): BracketGender | undefined {
    if (event === 'doubles' || event === 'men_doubles') return 'male'
    if (event === 'women_doubles') return 'female'
    return event === 'mixed_doubles' ? player.gender : undefined
}

/**
 * 명단 → 엔진의 배치 대상. 열쇠는 선수 id다.
 * **전원을 회원으로 넘긴다** — 엔진의 「게임마다 회원 1명」은 저장할 수 있는 게임을 만들려는 매칭 보드의 규칙이고, 여기서는 저장하지 않는다.
 * NTRP: 균형이면 적은 값(빈 값은 아는 사람들의 평균 — `toLineupPlayers`), 무작위면 모두 같은 값.
 */
export function toEnginePlayers(players: readonly BracketPlayer[], event: BracketEvent, basis: BracketBasis): LineupPlayer[] {
    const filled = toLineupPlayers(players.map((p) => ({ key: p.id, name: p.name, ntrp: p.ntrp, gender: engineGender(p, event), isMember: true })))
    return basis === 'random' ? filled.map((p) => ({ ...p, ntrp: FLAT_NTRP })) : filled
}

/** 1인당 게임 수 → 총 게임 수. 8명 · 4게임 · 복식 = 8게임. 1 ~ 상한으로 묶는다 */
export function bracketGameCount(playerCount: number, perPlayer: number, event: BracketEvent): number {
    if (playerCount <= 0 || perPlayer <= 0) return 0
    return Math.min(BRACKET_MAX_GAMES, Math.max(1, Math.round((playerCount * perPlayer) / seatSize(event))))
}

/** 조 · 팀마다의 명단(이름 순서 그대로) */
export function playersBySide(players: readonly BracketPlayer[], sideCount: number): BracketPlayer[][] {
    return Array.from({ length: sideCount }, (_, side) => players.filter((p) => p.side === side))
}

/**
 * 대진을 만들 수 없는 까닭 — 한 줄씩. 비면 만들 수 있다.
 * 눌러도 아무 일이 없으면 고장으로 보인다(매칭 보드 E2E 11-27) — 빈 결과 대신 무엇이 모자란지 말한다.
 */
export function bracketBlockers(setup: BracketSetup): string[] {
    const seats = seatSize(setup.event)
    const label = EVENT_LABEL[setup.event]
    if (!isSided(setup.mode)) {
        return setup.players.length < seats ? [`${label} 대진에는 ${seats}명 이상 필요합니다(지금 ${setup.players.length}명).`] : []
    }
    const sides = playersBySide(setup.players, setup.sideNames.length)
    const need = setup.mode === 'interclub' ? teamSize(setup.event) : seats
    const short = sides.flatMap((list, i) => (list.length < need ? [`「${setup.sideNames[i]}」에 ${need}명 이상 필요합니다(지금 ${list.length}명).`] : []))
    // 조별은 한 조라도 되면 그 조의 대진은 만든다 — 모든 조가 모자랄 때만 막는다. 교류전은 두 팀이 다 있어야 한다
    if (setup.mode === 'group') return short.length === sides.length ? short : []
    return short
}

/**
 * 만들 수는 있지만 알아 둘 것 — 결과 위에 한 줄씩.
 * 혼복인데 성별이 빈 사람, NTRP 균형인데 NTRP를 적은 사람이 없는 경우.
 */
export function bracketNotes(setup: BracketSetup): string[] {
    const notes: string[] = []
    const players = setup.players
    if (usesGender(setup.event)) {
        const blank = players.filter((p) => !p.gender).length
        if (blank > 0) notes.push(`성별이 빈 ${blank}명은 아무 자리에나 섭니다. 혼복은 성별을 채워야 1남 1녀로 짝을 맞춥니다.`)
    }
    const byNtrp = setup.mode === 'ntrp' || (isSided(setup.mode) && setup.basis === 'ntrp')
    if (byNtrp && players.length > 0) {
        const known = players.filter((p) => p.ntrp !== undefined).length
        if (known === 0) notes.push('NTRP를 적은 사람이 없어 무작위와 같은 대진이 됩니다.')
        else if (known < players.length) notes.push(`NTRP가 빈 ${players.length - known}명은 적은 사람들의 평균으로 계산합니다.`)
    }
    // 상한에 걸리면 말한다 — 게임 수를 엔진에 넘기기 전에 잘라 엔진의 경고가 서지 않는다(조별은 `mode-group.ts`가 조 합계로 말한다)
    if (setup.mode !== 'group' && players.length > 0 && Math.round((players.length * setup.perPlayer) / seatSize(setup.event)) > BRACKET_MAX_GAMES) {
        notes.push(`한 번에 만들 수 있는 게임은 ${BRACKET_MAX_GAMES}개까지라 1인당 게임 수가 ${setup.perPlayer}게임보다 적습니다.`)
    }
    const names = players.map((p) => p.name.trim())
    if (names.some((name) => name === '')) notes.push('이름이 빈 사람이 있습니다. 대진표에는 「이름 없음」으로 적힙니다.')
    if (new Set(names.filter(Boolean)).size < names.filter(Boolean).length) notes.push('같은 이름이 둘 이상 있습니다. 대진표에서 구별되도록 이름을 고쳐 주세요.')
    if (setup.mode === 'group') {
        const sides = playersBySide(players, setup.sideNames.length)
        const seats = seatSize(setup.event)
        sides.forEach((list, i) => {
            // 이름은 고칠 수 있어 조사를 붙이지 않는다(「상급」+는)
            if (list.length > 0 && list.length < seats) notes.push(`「${setup.sideNames[i]}」 — ${seats}명이 안 돼 대진에서 빠집니다(지금 ${list.length}명).`)
        })
    }
    if (setup.mode === 'interclub') {
        // 교류전은 게임마다 두 팀이 같은 수로 선다 — 인원이 크게 다르면 적은 팀이 그만큼 더 뛴다(2명 대 10명이면 12게임 대 2~3게임)
        const [a, b] = playersBySide(players, setup.sideNames.length).map((list) => list.length)
        if (Math.min(a, b) >= teamSize(setup.event) && Math.max(a, b) >= Math.min(a, b) * 1.5) {
            notes.push(`두 팀의 인원이 달라(${a}명 · ${b}명) 인원이 적은 팀이 더 많이 뜁니다. 팀마다의 게임 수는 위의 줄에서 확인해 주세요.`)
        }
    }
    return notes
}
