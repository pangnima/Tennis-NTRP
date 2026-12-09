/**
 * 경기 결과(승/패/무)의 말과 모양 — 한 곳.
 * 결과 라벨·결과 칸 색·전적 문구·스코어 글자를 화면마다 따로 적으면 같은 결과가 화면마다 다르게 읽힌다
 * (예전에는 「3게임 3패」/「0승 3패」, 「6-4」/「6:4」, W·L 글자/승·패 글자가 섞여 있었다).
 * 무·미확정은 회색 바탕 + 기본색 글자다(값을 흐리게 하지 않는다).
 */

/** 결과 라벨 — 결과 칩·결과 칸·문장이 모두 이 말을 쓴다 */
export const OUTCOME_LABEL: Record<'win' | 'loss' | 'draw', string> = {
    win: '승',
    loss: '패',
    draw: '무',
}

/** 결과 칸(최근 폼·상대 전적)의 W/L/D 키 → 라벨. 칸은 영문 글자가 아니라 「승/패/무」로 말한다 */
export const OUTCOME_CELL_LABEL: Record<'W' | 'L' | 'D', string> = {
    W: OUTCOME_LABEL.win,
    L: OUTCOME_LABEL.loss,
    D: OUTCOME_LABEL.draw,
}

/** 결과 칸 색 — `OutcomeCell` 하나가 쓴다 */
export const OUTCOME_CELL_STYLE: Record<'W' | 'L' | 'D', string> = {
    W: 'bg-win/20 text-win border-win/30',
    L: 'bg-loss/20 text-loss border-loss/30',
    D: 'bg-muted text-foreground border-border',
}

// ── 내 경기 결과 미확정(게임 스코어 없음) 배지 ──────
export const PENDING_RESULT_LABEL = '미확정'
export const PENDING_RESULT_BADGE = 'bg-muted text-foreground border border-dashed border-border'
export const PENDING_RESULT_BAR = 'bg-border'

/** 전적: 「3승 1패」 · 「0승 3패」(승·패는 0도 적는다) · 무가 있으면 「3승 1패 1무」 */
export function formatRecord(wins: number, losses: number, draws = 0): string {
    return `${wins}승 ${losses}패${draws > 0 ? ` ${draws}무` : ''}`
}

/** 게임 수 + 전적: 「4게임 3승 1패」 · 「3게임 0승 3패」 · 「5게임 2승 2패 1무」 — 경기 결과의 묶음·월 머리, 랭킹 카드 */
export function formatTally(t: { games: number; wins: number; losses: number; draws: number }): string {
    return `${t.games}게임 ${formatRecord(t.wins, t.losses, t.draws)}`
}

/** 스코어 글자: 「6:4」 — 보드의 「6 : 4」와 같은 기호. 스코어를 글자로 적을 때는 언제나 이 모양이다 */
export function formatScore(a: number, b: number): string {
    return `${a}:${b}`
}
