/** 게임 액션 자격 — DB `lock_editable_game`·`set_game_locked` 가드의 거울. 화면은 이 술어로 버튼을 그린다. */
import type { Game } from '@/types'

/**
 * 경기 결과의 게임 줄에서 고치고 지울 수 있나: 잠기지 않았고, 그 게임의 회원 참가자 ∨ 작성자.
 * DB는 매칭 호스트·그 매칭의 참가자도 받지만(0098) 그쪽은 매칭의 게임 보드가 맡는다 — 이 술어는 내가 뛴 게임의 목록만 본다.
 */
export function canEditGame(game: Game, viewerId: string): boolean {
    if (game.locked) return false
    return game.createdBy === viewerId || game.players.some((p) => p.userId === viewerId)
}

/**
 * 매칭 밖 게임의 [확정]은 기록한 사람만. 매칭 게임은 호스트가 매칭을 확정한다.
 * 확정은 되돌릴 수 없다(0118) — 잠긴 게임에는 버튼이 없고 「확정됨」만 보인다.
 */
export function canLockGame(game: Game, viewerId: string): boolean {
    return !game.matchId && game.createdBy === viewerId
}
