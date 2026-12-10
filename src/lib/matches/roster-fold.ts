/**
 * 긴 참가자 명단 접기(RS-15) — 정원이 큰 매칭(30명 이상)은 명단만으로 화면 6~7장이 된다.
 * `ROSTER_FOLD_MIN`명을 넘으면 앞의 `ROSTER_FOLD_HEAD`명만 보이고 나머지는 [N명 더 보기] 뒤로 간다.
 * **언제나 보이는 줄**: 내 줄 · 아직 정산하지 않은 줄(받는 사람이 눌러야 할 줄이고, 낼 사람이 찾는 줄이다).
 * 순서는 바꾸지 않는다 — 숨길 줄만 고른다.
 */
export const ROSTER_FOLD_MIN = 12
export const ROSTER_FOLD_HEAD = 10

export type RosterFoldRow = { isMe: boolean; due: boolean }

/** 접었을 때 숨는 줄의 번호들. 접을 일이 없으면 빈 배열 */
export function foldedRosterIndexes(rows: RosterFoldRow[]): number[] {
    if (rows.length <= ROSTER_FOLD_MIN) return []
    const hidden: number[] = []
    rows.forEach((row, i) => {
        if (i >= ROSTER_FOLD_HEAD && !row.isMe && !row.due) hidden.push(i)
    })
    // 한두 줄을 숨기려고 버튼을 두지 않는다
    return hidden.length >= 2 ? hidden : []
}
