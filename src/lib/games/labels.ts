/** 게임 선수의 이름 표기(12-15 밤) — 순수. 라벨 지도는 서버 길목 `fetchMemberLabels`가 만든다 */
import { maskName } from '@/lib/profile/mask-name'
import { RESERVED_WITHDRAWN_NAME } from '@/lib/profile/nickname'
import type { Game, GamePlayer } from '@/types'

type Labels = ReadonlyMap<string, string>

/** 게임들에 든 회원 id 전부(선수 + 마지막으로 고친 사람) — 라벨을 한 번에 읽는 재료 */
export function gameMemberIds(games: readonly Game[]): string[] {
    return [...new Set(games.flatMap((g) => [...g.players.flatMap((p) => (p.userId ? [p.userId] : [])), ...(g.updatedBy ? [g.updatedBy] : [])]))]
}

/**
 * 회원 좌석 하나 — 지도의 라벨로. **비회원은 그대로**(이름이 곧 키 `guest:<이름>`).
 * 탈퇴했거나 지도에 없으면(볼 수 없는 회원) 스냅샷 이름을 가린다 — 게임에는 「스냅샷 이름 + 탈퇴 배지」가 서는 자리라
 * 「탈퇴한 회원」 대신 가린 스냅샷(「김*수」)을 둔다. 「탈퇴한 회원」은 활동 회원이 쓸 수 없는 이름이라 문자열로 가를 수 있다.
 */
export function labelPlayer(p: GamePlayer, labels: Labels): GamePlayer {
    if (!p.userId) return p
    const label = labels.get(p.userId)
    if (label === RESERVED_WITHDRAWN_NAME) return { ...p, name: maskName(p.name), deleted: true }  // 매칭 게임의 좌석은 탈퇴 여부를 싣지 않는다 — 배지의 재료
    if (p.deleted || !label) return { ...p, name: maskName(p.name) }
    return { ...p, name: label }
}

/** 게임마다 회원 좌석·고친 사람의 이름을 라벨로 바꾼다 */
export function labelGamePlayers<T extends Game>(games: readonly T[], labels: Labels): T[] {
    return games.map((g) => ({
        ...g,
        players: g.players.map((p) => labelPlayer(p, labels)),
        updatedByName: g.updatedBy
            ? (labels.get(g.updatedBy) ?? (g.updatedByName ? maskName(g.updatedByName) : undefined))
            : g.updatedByName,
    }))
}
