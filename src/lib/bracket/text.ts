import { NAME_MAX, SIDE_NAME_MAX, TITLE_MAX } from './types'

// 보이지 않는 글자 — 제어 문자 · 폭 없는 글자 · 방향 표식. 붙여넣은 명단과 남이 만든 링크에서 걷는다
const INVISIBLE = /[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202f\u2060\ufeff]/g
/** 링크 코덱(`codec.ts`)이 구분자로 쓰는 글자 — 이름 · 제목에 들어오면 빈칸으로 바꾼다 */
const RESERVED = /[~|;,]/g

const tidy = (text: string, max: number) => text.replace(INVISIBLE, '').replace(RESERVED, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim()

/** 선수 이름 — 구분자 · 보이지 않는 글자를 걷고 20자로 묶는다 */
export const cleanName = (text: string) => tidy(text, NAME_MAX)
/** 화면 · 문구 · 링크에 적는 이름 — 이름 칸을 비워 둔 사람도 자리는 있다 */
export const shownName = (text: string) => cleanName(text) || '이름 없음'
/** 모임 이름 */
export const cleanTitle = (text: string) => tidy(text, TITLE_MAX)
/** 조 · 팀 이름 */
export const cleanSideName = (text: string) => tidy(text, SIDE_NAME_MAX)

/**
 * 칸에 치는 동안의 값 — 구분자와 보이지 않는 글자만 걷고 **빈칸은 그대로 둔다**(치는 중인 「김 」의 끝 빈칸을 지우면 다음 글자가 붙는다).
 * 저장 · 공유 직전에는 `clean*`으로 다듬는다.
 */
export const typed = (text: string, max: number) => text.replace(INVISIBLE, '').replace(RESERVED, ' ').slice(0, max)

/** NTRP는 한 자리 소수로 둔다(가입 값 · 비회원 값과 같은 자릿수 — 링크도 그 자리까지 담는다) */
export const roundNtrp = (value: number) => Math.round(value * 10) / 10

/**
 * NTRP 칸의 글자 → 값. 빈 칸은 `undefined`(안 적음), 1.0~7.0 밖이거나 숫자가 아니면 `null`(받지 않는다).
 * 치는 중의 「3.」도 3으로 읽는다.
 */
export function parseNtrpText(text: string): number | undefined | null {
    const trimmed = text.trim()
    if (trimmed === '') return undefined
    if (!/^\d(?:\.\d{0,2})?$/.test(trimmed)) return null
    const value = Number(trimmed)
    return value >= 1 && value <= 7 ? roundNtrp(value) : null
}

export const ntrpText = (value: number | undefined) => (value === undefined ? '' : value.toFixed(1))
