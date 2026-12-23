import { cleanName, roundNtrp } from './text'
import type { BracketGender } from './types'

/** 붙여넣은 명단의 한 사람 — 미리보기의 한 줄 */
export type RosterRow = {
    name: string
    gender?: BracketGender
    ntrp?: number
    /** 1.0~7.0 밖의 숫자가 붙어 있어 NTRP로 쓰지 않았다 */
    ntrpIgnored?: boolean
    /** 넣지 않는 까닭 — 같은 이름이 이미 있다 / 인원 상한을 넘는다 */
    skip?: 'duplicate' | 'over'
}

const GENDER: Record<string, BracketGender> = {
    남: 'male', 남자: 'male', 남성: 'male', m: 'male', male: 'male', 男: 'male',
    여: 'female', 여자: 'female', 여성: 'female', f: 'female', female: 'female', 女: 'female',
}
const NUMBER = /^\d{1,2}(?:\.\d{1,2})?$/
/** 숫자와 기호뿐인 토큰(전화번호 · 날짜) — 이름으로 쓰지 않는다 */
const NUMERIC_ONLY = /^[\d\-+.:]+$/
const LATIN = /^[A-Za-z.'-]+$/
/** 이름 끝에 붙은 소수(「홍길동3.0」) — 「홍길동2」(동명이인 표시)는 건드리지 않는다 */
const GLUED_NTRP = /^(.*[^\d.])(\d\.\d{1,2})$/
/** 줄 머리의 번호 · 글머리표 — 「1. 홍길동」 「2) 김영희」 「- 박철수」. 「3.5 홍길동」의 3.은 번호가 아니다 */
const BULLET = /^\s*(?:\d{1,2}\s*[.)](?!\d)|[-*•·▪◦‣])\s*/
/** 줄 머리의 이름표 — 「참석: 홍길동, 김영희」 */
const LABEL = /^[^\d:：]{1,10}[:：]\s*/

/** 그림 글자(체크 표시 · 별) · 원문자 번호(동그라미 숫자) — 이름이 아니다 */
const DECOR = /[\p{Extended_Pictographic}\uFE0F\u200D\u2460-\u24FF\u2776-\u2793]/gu
/** 제목 줄 — 날짜 · 시각이 든 줄(「12월 20일 참석명단」 「토요일 19시 올림픽공원」)은 사람이 아니다 */
const HEADER_LINE = /\d{1,4}\s*(?:년|월|일|시|분)(?:\s|$|[^\p{L}])|\d{1,2}\/\d{1,2}(?:\s|$)|\d{1,2}\.\d{2}(?:\s|$)|[월화수목금토일]요일/u
/** 제목에만 쓰는 말 — 이름으로 넣지 않는다 */
const HEADER_WORD = new Set(['명단', '참석명단', '참가명단', '참석자명단', '참가자명단', '참석자', '참가자', '참석', '참가', '불참', '대기', '대기자'])
const HAS_LETTER = /\p{L}/u

type Draft = { name: string; gender?: BracketGender; ntrp?: number; ntrpIgnored?: boolean }

/**
 * 한 줄 → 사람들. 쉼표는 사람을 가르지만 **성별 · NTRP는 쉼표를 넘어 앞사람에게 붙는다**(표에서 긁은 「홍길동,남,3.0」).
 * 이름 앞에 먼저 온 값(「3.0 홍길동」)은 다음 사람의 것이다.
 */
function parseLine(line: string, out: Draft[]): void {
    let current: Draft | null = null
    let pending: Omit<Draft, 'name'> = {}
    const target = () => current ?? pending
    for (const chunk of line.split(/[,，、;]/)) {
        // 쉼표를 넘어 영문 이름을 잇지 않는다(「Tom, Lee」는 두 사람)
        let fresh = true
        for (const raw of chunk.split(/\s+/).filter(Boolean)) {
            const gender = GENDER[raw.toLowerCase()]
            if (gender) {
                target().gender = gender
                continue
            }
            if (NUMBER.test(raw)) {
                const value = Number(raw)
                if (value >= 1 && value <= 7) target().ntrp = roundNtrp(value)
                else target().ntrpIgnored = true
                continue
            }
            // 글자가 하나도 없거나(기호 · 숫자뿐) 제목에만 쓰는 말이면 사람이 아니다
            if (NUMERIC_ONLY.test(raw) || !HAS_LETTER.test(raw) || HEADER_WORD.has(raw)) continue
            const glued = GLUED_NTRP.exec(raw)
            const word = glued ? glued[1] : raw
            // 영문 이름은 빈칸으로 이어진다(「Tom Lee」) — 한글 이름은 빈칸마다 다른 사람이다
            if (!fresh && current && LATIN.test(current.name.replace(/ /g, '')) && LATIN.test(word) && current.ntrp === undefined && !current.gender) {
                current.name = `${current.name} ${word}`
            } else {
                current = { name: word, ...pending }
                pending = {}
                out.push(current)
            }
            fresh = false
            if (glued) {
                const value = Number(glued[2])
                if (value >= 1 && value <= 7) current.ntrp = roundNtrp(value)
                else current.ntrpIgnored = true
            }
        }
    }
}

/**
 * 붙여넣은 명단 → 사람들. 카톡에서 긁어 온 글자를 너그럽게 읽는다:
 *   홍길동 남 3.0            한 줄에 한 사람(성별 · NTRP는 있으면)
 *   박철수, 이민수, 최지훈    쉼표로 여러 사람
 *   1. 홍길동 / - 김영희      줄 머리의 번호 · 글머리표는 걷는다(「1.」이 NTRP 1.0이 되지 않게)
 *   홍길동(여/2.5)           괄호 · 빗금은 빈칸으로 본다
 *   홍길동,남,3.0            표에서 긁은 줄 — 값은 쉼표를 넘어 앞사람에게 붙는다
 *   (체크 그림) 홍길동        그림 글자 · 원문자 번호(동그라미 숫자)는 걷는다
 *   12월 20일 참석명단       날짜 · 시각 · 요일이 든 줄은 제목이라 건너뛴다(「명단」 「참석자」 같은 말도 이름이 아니다)
 * 이름 뒤의 「남 · 여 · M · F」와 1.0~7.0의 숫자는 그 사람의 성별 · NTRP다. 범위 밖 숫자는 버리고 표시만 남긴다.
 * **같은 이름은 넣지 않는다**(`skip: 'duplicate'` — 이미 있는 이름 `taken`과 앞줄 모두) · 자리가 없으면 `skip: 'over'`(`room` = 더 넣을 수 있는 수).
 * 틀리게 읽힌 줄은 화면의 미리보기에서 보고, 넣은 뒤 명단에서 고친다.
 */
export function parseRoster(text: string, opts: { taken?: readonly string[]; room?: number } = {}): RosterRow[] {
    const drafts: Draft[] = []
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.replace(DECOR, ' ')
        // 「3.5」 「3.25」 같은 NTRP가 따로 선 줄은 날짜가 아니다(「12/20」 「12.20」만 날짜로 본다)
        if (HEADER_LINE.test(line) && !/(?:^|\s)[1-7]\.\d{1,2}(?:\s|$)/.test(line)) continue
        const body = line.replace(LABEL, '').replace(BULLET, '').replace(/[()[\]{}<>/|]/g, ' ')
        // 줄 머리의 맨숫자(「1 홍길동」)도 번호다 — 뒤에 이름이 있을 때만
        const numbered = /^\s*\d{1,2}\s+\S/.test(body) ? body.replace(/^\s*\d{1,2}\s+/, '') : body
        parseLine(numbered, drafts)
    }
    const seen = new Set((opts.taken ?? []).map((name) => name.trim()))
    let room = opts.room ?? Infinity
    return drafts.flatMap((draft): RosterRow[] => {
        const name = cleanName(draft.name)
        if (!name) return []
        const row: RosterRow = { ...draft, name }
        if (seen.has(name)) return [{ ...row, skip: 'duplicate' }]
        seen.add(name)
        if (room <= 0) return [{ ...row, skip: 'over' }]
        room -= 1
        return [row]
    })
}
