import { buildLineup, effectiveCourtCount } from '@/lib/games/lineup'

import { buildGroupBracket } from './mode-group'
import { buildInterclubBracket } from './mode-interclub'
import { bracketBlockers, bracketGameCount, bracketNotes, engineType, toEnginePlayers } from './players'
import { bracketShape, chunkGames, withResting } from './rounds'
import { BRACKET_MAX_GAMES, type BracketResult, type BracketSetup } from './types'

/** 무작위 · NTRP 균형 — 명단 전체를 한 판으로. 매칭 보드와 같은 `buildLineup` 그대로다 */
function buildOpenBracket(setup: BracketSetup): BracketResult {
    const players = toEnginePlayers(setup.players, setup.event, setup.mode === 'random' ? 'random' : 'ntrp')
    const type = engineType(setup.event)
    const lineup = buildLineup(players, {
        matchType: type, games: bracketGameCount(players.length, setup.perPlayer, setup.event), seed: setup.seed, courts: setup.courts, maxGames: BRACKET_MAX_GAMES,
    })
    const courts = effectiveCourtCount(players.length, type, setup.courts)
    return { rounds: withResting(chunkGames(lineup.games, courts), setup.players.map((p) => p.id)), warnings: lineup.warnings }
}

/**
 * 설정 → 대진표. **같은 설정 = 같은 대진표**다(시드까지 설정의 일부) — 화면은 결과를 저장하지 않고 이 함수를 다시 부른다.
 * 만들 수 없으면 `rounds`가 비고 `warnings`가 까닭을 말한다(인원이 모자람). 만들었으면 `warnings`는 알아 둘 것이다.
 */
export function buildBracket(setup: BracketSetup): BracketResult {
    const blockers = bracketBlockers(setup)
    if (blockers.length > 0) return { rounds: [], warnings: blockers }
    const built = setup.mode === 'group' ? buildGroupBracket(setup) : setup.mode === 'interclub' ? buildInterclubBracket(setup) : buildOpenBracket(setup)
    return { rounds: built.rounds, warnings: [...bracketNotes(setup), ...built.warnings] }
}

/** [다시 뽑기]가 시도하는 시드 수 */
const REROLL_TRIES = 20

/**
 * [다시 뽑기] — 시드를 올려 **실제로 다른 대진**이 나오는 첫 시드를 찾는다. 실력 균형은 가장 좋은 조합이 하나로 정해지는 일이 잦고
 * 혼복 4명(남 2 · 여 2)은 짝이 둘뿐이라 시드와 무관하다(`mixedFourGames`) — 눌러도 그대로면 고장으로 보이므로 `changed`로 알린다.
 */
export function rerollSeed(setup: BracketSetup): { seed: number; changed: boolean } {
    const now = bracketShape(buildBracket(setup))
    for (let step = 1; step <= REROLL_TRIES; step += 1) {
        const seed = setup.seed + step
        if (bracketShape(buildBracket({ ...setup, seed })) !== now) return { seed, changed: true }
    }
    return { seed: setup.seed + 1, changed: false }
}
