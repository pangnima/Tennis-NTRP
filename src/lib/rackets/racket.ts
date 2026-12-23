import { STRING_DEFAULTS, STRING_TYPES, TARGET_DAYS_RANGE, TARGET_GAMES_RANGE, type StringType } from '@/lib/rackets/string-health'

/**
 * 라켓(0143) — 타입 · 입력 검사. DB `save_racket`의 거울. 본인만 읽고 쓴다.
 */
export const RACKET_NAME_MAX = 40
export const STRING_NAME_MAX = 40
export const TENSION_MAX = 20
export const RACKETS_MAX = 10

export type Racket = {
    id: string
    name: string
    primary: boolean
    stringType: StringType
    stringName: string | null
    /** 텐션 — 글자 그대로(「50」 · 「50/48」) */
    tension: string | null
    /** 줄을 간 날 'YYYY-MM-DD' — 교체 주기의 기준일 */
    lastStrungAt: string
    targetGames: number
    targetDays: number
}

export type RacketLog = { id: string; racketId: string; racketName: string; kind: 'lesson' | 'restring'; gameDelta: number; occurredOn: string }

/** 폼의 값 — 숫자 칸도 글자로 든다(비워 둔 칸을 0으로 바꾸지 않는다) */
export type RacketForm = {
    name: string; stringType: StringType; stringName: string; tension: string
    lastStrungAt: string; targetGames: string; targetDays: string
}

export function emptyRacketForm(today: string): RacketForm {
    const d = STRING_DEFAULTS.poly
    return { name: '', stringType: 'poly', stringName: '', tension: '', lastStrungAt: today, targetGames: String(d.games), targetDays: String(d.days) }
}

export function toRacketForm(r: Racket): RacketForm {
    return {
        name: r.name, stringType: r.stringType, stringName: r.stringName ?? '', tension: r.tension ?? '',
        lastStrungAt: r.lastStrungAt, targetGames: String(r.targetGames), targetDays: String(r.targetDays),
    }
}

/**
 * 줄 종류를 바꿨을 때의 교체 기준 — **손대지 않은 칸만** 새 종류의 권장값으로 바꾼다
 * (지금 값이 옛 종류의 권장값 그대로면 손대지 않은 것이다. 본인이 고친 값은 덮어쓰지 않는다).
 */
export function retargetForType(form: RacketForm, next: StringType): RacketForm {
    const before = STRING_DEFAULTS[form.stringType]
    const after = STRING_DEFAULTS[next]
    return {
        ...form, stringType: next,
        targetGames: form.targetGames === String(before.games) ? String(after.games) : form.targetGames,
        targetDays: form.targetDays === String(before.days) ? String(after.days) : form.targetDays,
    }
}

const isWholeNumber = (v: string) => /^\d{1,3}$/.test(v.trim())

/** 교체한 날 — 틀리면 이유, 맞으면 null. 앞날은 안 된다 */
export function validateStrungDate(date: string, today: string): string | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return '줄을 간 날짜를 골라 주세요.'
    if (date > today) return '줄을 간 날짜는 오늘까지만 고를 수 있습니다.'
    return null
}

/** 틀리면 이유, 맞으면 null */
export function validateRacket(form: RacketForm, today: string): string | null {
    const name = form.name.trim()
    if (name.length < 1 || name.length > RACKET_NAME_MAX) return `라켓 이름을 1~${RACKET_NAME_MAX}자로 적어 주세요.`
    if (!(STRING_TYPES as readonly string[]).includes(form.stringType)) return '스트링 종류를 골라 주세요.'
    if (form.stringName.trim().length > STRING_NAME_MAX) return `스트링 이름은 ${STRING_NAME_MAX}자까지 적을 수 있습니다.`
    if (form.tension.trim().length > TENSION_MAX) return `텐션은 ${TENSION_MAX}자까지 적을 수 있습니다.`
    const date = validateStrungDate(form.lastStrungAt, today)
    if (date) return date
    const games = Number(form.targetGames)
    if (!isWholeNumber(form.targetGames) || games < TARGET_GAMES_RANGE.min || games > TARGET_GAMES_RANGE.max) {
        return `교체 기준 게임 수는 ${TARGET_GAMES_RANGE.min}~${TARGET_GAMES_RANGE.max} 사이로 적어 주세요.`
    }
    const days = Number(form.targetDays)
    if (!isWholeNumber(form.targetDays) || days < TARGET_DAYS_RANGE.min || days > TARGET_DAYS_RANGE.max) {
        return `교체 기준 날 수는 ${TARGET_DAYS_RANGE.min}~${TARGET_DAYS_RANGE.max} 사이로 적어 주세요.`
    }
    return null
}

/** 줄 정보 한 줄 — 「폴리 · 알루파워 · 50/48」(없는 것은 건너뛴다) */
export function stringSummary(r: Pick<Racket, 'stringName' | 'tension'>, typeLabel: string): string {
    return [typeLabel, r.stringName, r.tension].filter(Boolean).join(' · ')
}
