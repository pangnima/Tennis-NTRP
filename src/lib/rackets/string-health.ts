/**
 * 스트링 교체 주기(0143) — 순수 규칙.
 * 기준은 둘이다: 줄을 갈고 **지난 날 수**와 그 뒤에(다음 날부터) **친 게임 수**. 둘 가운데 더 찬 쪽이 상태를 정한다
 * (자주 치는 사람은 게임 수가, 가끔 치는 사람은 날짜가 먼저 찬다 — 줄은 치지 않아도 늘어진다).
 * 게임 수는 저장하지 않고 내 경기 기록에서 센다: 복식 1 · 단식 2(혼자 공을 다 친다) · 레슨 1회 2.
 */
export const STRING_TYPES = ['poly', 'hybrid', 'multi', 'gut'] as const
export type StringType = (typeof STRING_TYPES)[number]

export const STRING_TYPE_LABEL: Record<StringType, string> = {
    poly: '폴리', hybrid: '하이브리드', multi: '멀티 · 인조쉽', gut: '내추럴 거트',
}

/** 종류마다의 권장 교체 기준 — 폼이 처음 채우는 값이고 본인이 고친다 */
export const STRING_DEFAULTS: Record<StringType, { games: number; days: number }> = {
    poly: { games: 40, days: 90 },
    hybrid: { games: 50, days: 120 },
    multi: { games: 60, days: 150 },
    gut: { games: 80, days: 180 },
}

/** 「스트링 종류 알아보기」의 설명 — 폼의 접히는 도움말이 그대로 읽는다 */
export const STRING_TYPE_HELP: ReadonlyArray<{ type: StringType; body: string }> = [
    { type: 'poly', body: '단단한 한 가닥 줄. 스핀과 컨트롤이 좋지만 텐션이 빨리 풀려 가장 자주 갑니다. 끊어지지 않아도 탄성이 죽으면 팔에 부담이 갑니다.' },
    { type: 'hybrid', body: '세로줄과 가로줄을 다른 종류로 맨 조합(예: 폴리 + 멀티). 폴리의 스핀에 부드러움을 더하고 수명은 그 사이입니다.' },
    { type: 'multi', body: '가는 실을 여러 가닥 꼰 부드러운 줄. 팔이 편하고 텐션이 천천히 풀립니다. 겉이 일어나기 시작하면 갈 때입니다.' },
    { type: 'gut', body: '천연 소재 줄. 탄성과 텐션 유지가 가장 좋아 오래 쓰지만 비싸고 물기에 약합니다.' },
]
export const STRING_HELP_NOTE = '권장값은 주 2~3회 치는 동호인 기준의 어림값입니다. 치는 세기와 횟수에 맞게 고쳐 쓰세요.'

export const TARGET_GAMES_RANGE = { min: 5, max: 300 } as const
export const TARGET_DAYS_RANGE = { min: 14, max: 365 } as const

/** 게임 수의 가중치 — 단식은 복식의 두 배로 센다 */
export const GAME_WEIGHT = { doubles: 1, singles: 2 } as const
/** 레슨 1회 = 2게임(DB `add_racket_lesson`과 같은 값) */
export const LESSON_GAMES = 2

/** 이 값부터 「교체 임박」 · 1부터 「교체 권장」 */
export const SOON_RATIO = 0.8

export type StringStatus = 'ok' | 'soon' | 'due'
export const STRING_STATUS_LABEL: Record<StringStatus, string> = { ok: '양호', soon: '교체 임박', due: '교체 권장' }

export type UsageGame = { playedAt: string; matchType: string; scored: boolean }
export type UsageLog = { kind: string; gameDelta: number; occurredOn: string }

/**
 * 줄을 간 **다음 날부터** 쓴 게임 수 — 스코어가 있는 게임만(예정 게임 제외). 교체한 날의 게임은 세지 않는다
 * (오너 결정 12-24 — 게임에는 시각이 없어, 그날 치고 나서 줄을 갈면 옛 줄로 친 게임이 새 줄에 섞였다).
 * 레슨은 손으로 누르는 것이라 순서를 안다: 교체한 날의 레슨은 **[교체 완료]를 누른 뒤에 더한 것만** 센다
 * (`logs`는 최근 순 — 그날의 교체 이력보다 앞에 놓인 레슨이 뒤에 더한 것이다. 교체 이력이 없는 날 = 등록 · 수정으로 정한 날이면 그날 레슨을 모두 센다).
 * `countGames`가 false면(주력이 아닌 라켓) 경기 기록은 세지 않고 레슨만 센다.
 */
export function usedGames(lastStrungAt: string, games: UsageGame[], logs: UsageLog[], countGames = true): number {
    const played = countGames
        ? games.reduce((sum, g) => (g.scored && g.playedAt > lastStrungAt ? sum + (g.matchType === 'singles' ? GAME_WEIGHT.singles : GAME_WEIGHT.doubles) : sum), 0)
        : 0
    let restrungThatDay = false
    let lessons = 0
    for (const l of logs) {
        if (l.kind === 'restring') { if (l.occurredOn === lastStrungAt) restrungThatDay = true; continue }
        if (l.kind !== 'lesson') continue
        if (l.occurredOn > lastStrungAt || (l.occurredOn === lastStrungAt && !restrungThatDay)) lessons += l.gameDelta
    }
    return played + lessons
}

/** 줄을 갈고 지난 날 수 — 날짜 글자('YYYY-MM-DD')끼리의 차. 앞날이면 0 */
export function daysSince(lastStrungAt: string, today: string): number {
    const diff = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${lastStrungAt}T00:00:00Z`)
    return Number.isFinite(diff) ? Math.max(Math.round(diff / 86_400_000), 0) : 0
}

export type StringHealth = {
    used: number; targetGames: number; days: number; targetDays: number
    gameRatio: number; dayRatio: number
    /** 둘 가운데 더 찬 쪽 */
    ratio: number
    status: StringStatus
}

export function stringHealth(input: { used: number; days: number; targetGames: number; targetDays: number }): StringHealth {
    const gameRatio = input.targetGames > 0 ? input.used / input.targetGames : 0
    const dayRatio = input.targetDays > 0 ? input.days / input.targetDays : 0
    const ratio = Math.max(gameRatio, dayRatio)
    return { ...input, gameRatio, dayRatio, ratio, status: ratio >= 1 ? 'due' : ratio >= SOON_RATIO ? 'soon' : 'ok' }
}

/** 게임 수 글자 — 정수면 그대로, 아니면 소수 한 자리 */
export function formatUsed(n: number): string {
    return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

/** 「18 / 40게임 · 32 / 90일」 — 두 지표를 나란히 */
export function healthLine(h: Pick<StringHealth, 'used' | 'targetGames' | 'days' | 'targetDays'>): string {
    return `${formatUsed(h.used)} / ${h.targetGames}게임 · ${h.days} / ${h.targetDays}일`
}

/** 막대의 채움(0~100) */
export function gaugePercent(ratio: number): number {
    return Math.round(Math.min(Math.max(ratio, 0), 1) * 100)
}
