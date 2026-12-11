// 티어 사다리 — 티어(아이언~챌린저) · 단계(1·2·3 — 화면의 별 세 칸) · 점수(칸 안 0~99P). docs/rating.md §2.
// NTRP 값(1.0~7.0)은 그대로 두고 표시만 칸으로 묶는다. 오를 때는 경계에서, 내릴 때는 완충만큼 더 내려가야 하므로
// 칸은 「지난 칸 + 지금 값」으로 정해진다(`nextRung`) — 지금 칸은 `users.personal_step`에 저장한다.

export type RatingTier =
    | 'iron'
    | 'bronze'
    | 'silver'
    | 'gold'
    | 'platinum'
    | 'diamond'
    | 'master'
    | 'challenger'

/** 낮은 계급 → 높은 계급 순서. */
export const TIER_ORDER: RatingTier[] = [
    'iron', 'bronze', 'silver', 'gold', 'platinum', 'diamond', 'master', 'challenger',
]

export const TIER_LABELS: Record<RatingTier, string> = {
    iron: '아이언',
    bronze: '브론즈',
    silver: '실버',
    gold: '골드',
    platinum: '플래티넘',
    diamond: '다이아몬드',
    master: '마스터',
    challenger: '챌린저',
}

// 티어 색은 L3 토큰(--tier-*, globals.css) — 라이트/다크 값은 토큰이 갈라 쥔다(여기에 `dark:`를 쓰지 않는다).
// 글자는 카드·배경 위 4.5:1 이상을 colors.test.ts가 강제한다.
export const TIER_STYLE: Record<RatingTier, string> = {
    iron: 'text-tier-iron bg-tier-iron/10 border-tier-iron/40',
    bronze: 'text-tier-bronze bg-tier-bronze/10 border-tier-bronze/40',
    silver: 'text-tier-silver bg-tier-silver/10 border-tier-silver/40',
    gold: 'text-tier-gold bg-tier-gold/10 border-tier-gold/40',
    platinum: 'text-tier-platinum bg-tier-platinum/10 border-tier-platinum/40',
    diamond: 'text-tier-diamond bg-tier-diamond/10 border-tier-diamond/40',
    master: 'text-tier-master bg-tier-master/10 border-tier-master/40',
    challenger: 'text-tier-challenger bg-tier-challenger/10 border-tier-challenger/40',
}

// 포인트 글자색(텍스트 전용)
export const TIER_TEXT: Record<RatingTier, string> = {
    iron: 'text-tier-iron',
    bronze: 'text-tier-bronze',
    silver: 'text-tier-silver',
    gold: 'text-tier-gold',
    platinum: 'text-tier-platinum',
    diamond: 'text-tier-diamond',
    master: 'text-tier-master',
    challenger: 'text-tier-challenger',
}

/** 한 티어의 폭(NTRP) — 가입 때 고르는 값(1.0·1.5…4.0)의 간격과 같다 */
const TIER_WIDTH = 0.5
/**
 * 사다리의 바닥 — 맨 아래 티어(아이언)의 하한. **가입 값이 티어의 한가운데**에 오도록 가장 낮은 가입 값(1.0)에서 반 폭을 내린다:
 * 아이언 0.75~1.25 · 브론즈 ~1.75 · 실버 ~2.25 · 골드 ~2.75 · 플래티넘 ~3.25 · 다이아몬드 ~3.75 · 마스터 ~4.25 · 챌린저 4.25~(위가 열려 있다).
 * 값의 바닥이 1.0(MIN_RATING)이라 아이언의 아래 절반은 비어 있다. 구간은 이 값과 폭에서 나온다(가입 선택지와의 맞물림은 tier.test.ts가 지킨다).
 */
const LADDER_FLOOR = 1.0 - TIER_WIDTH / 2

// ── 단계 · 칸 ─────────────────────────────────────────────

/** 티어 안의 단계 수 — 1·2·3(별 ★☆☆ · ★★☆ · ★★★, 다 차면 다음 티어의 1). 홀수라야 가입 값이 가운데 단계의 50P에 선다 */
export const STEPS_PER_TIER = 3
/** 한 단계의 폭(NTRP) = 100P */
export const STEP_WIDTH = TIER_WIDTH / STEPS_PER_TIER
/** 글자로 말하는 단계 — 숫자가 클수록 높다(「골드 3」 다음이 「플래티넘 1」). 그림 자리는 별(`TierStars`) */
export const STEP_LABELS = ['1', '2', '3'] as const
export type TierStep = 0 | 1 | 2

/** 강등 완충(P) — 칸의 하한보다 이만큼 더 내려가야 아래 칸으로 간다. 승급선은 그대로다 */
export const DEMOTION_BUFFER_POINTS = 40
export const DEMOTION_BUFFER = (DEMOTION_BUFFER_POINTS / 100) * STEP_WIDTH

/** 맨 위 칸(챌린저 — 단계 없음). 칸 번호 = 티어 × 3 + 단계 (0 = 아이언 1 … 20 = 마스터 3 · 21 = 챌린저) */
export const TOP_RUNG = (TIER_ORDER.length - 1) * STEPS_PER_TIER

/** 경계값의 부동소수점 흔들림(2.75가 2.7499999로 잡히는 일)을 흡수한다 */
const EPS = 1e-9

function rungFloor(rung: number): number {
    return LADDER_FLOOR + rung * STEP_WIDTH
}

/**
 * 값만으로 본 칸(완충을 모른다) — 기록이 없는 자리(가입 값·예시)와 승급 판정만 쓴다.
 * 회원의 티어를 그리는 화면은 지키고 있는 칸(재생 결과 `rung` · 캐시 `cachedRung`)을 읽는다 — 호출 자리는 tier.test.ts가 지킨다.
 */
export function rungOf(rating: number): number {
    const raw = Math.floor((rating - LADDER_FLOOR) / STEP_WIDTH + EPS)
    return Math.min(Math.max(raw, 0), TOP_RUNG)
}

/**
 * 지난 칸과 새 값 → 새 칸. 오를 때는 경계를 넘는 순간, 내릴 때는 경계보다 `DEMOTION_BUFFER` 더 내려갔을 때만.
 * 지난 칸이 없으면(첫 게임 전) 값의 칸.
 */
export function nextRung(prev: number | null | undefined, rating: number): number {
    const raw = rungOf(rating)
    if (prev == null || raw >= prev) return raw
    return rating < rungFloor(prev) - DEMOTION_BUFFER - EPS ? raw : prev
}

/** 캐시(`users.personal_ntrp` · `personal_step`)로 읽는 칸 — 칸이 아직 없으면(백필 전) 값의 칸 */
export function cachedRung(rating: number, step: number | null | undefined): number {
    return step ?? rungOf(rating)
}

export function tierOfRung(rung: number): RatingTier {
    return TIER_ORDER[Math.min(Math.floor(rung / STEPS_PER_TIER), TIER_ORDER.length - 1)]
}

/** 칸의 단계(0 = 하 · 1 = 중 · 2 = 상). 챌린저는 단계가 없다(null). */
export function stepOfRung(rung: number): TierStep | null {
    return rung >= TOP_RUNG ? null : ((rung % STEPS_PER_TIER) as TierStep)
}

/** 칸의 이름 — 「골드 2」 · 「챌린저」 */
export function rungLabel(rung: number): string {
    const step = stepOfRung(rung)
    const name = TIER_LABELS[tierOfRung(rung)]
    return step === null ? name : `${name} ${STEP_LABELS[step]}`
}

/**
 * 엠블럼 정적 경로 — 칸마다 한 장(`public/tiers/{tier}-{1·2·3}.svg`, 방패 아래 별의 수 = 단계).
 * 챌린저는 단계가 없어 별 셋짜리 한 장을 쓴다. 교체는 같은 이름의 파일만 갈아 끼우면 된다.
 */
export function tierIconSrc(rung: number): string {
    const step = stepOfRung(rung)
    return `/tiers/${tierOfRung(rung)}-${step === null ? STEPS_PER_TIER : step + 1}.svg`
}

export type TierProgress = {
    /** 칸 번호(0~21) */
    rung: number
    tier: RatingTier
    step: TierStep | null
    /** 「골드 2」 */
    label: string
    /** 칸 안의 점수 0~99(100 = 다음 칸 0P). 완충 중이면 0. 챌린저는 위가 열려 있어 100을 넘는다 */
    points: number
    /** 다음 칸까지 남은 점수. 챌린저는 0 */
    pointsToPromote: number
    /** 강등 완충 중(값이 칸의 하한 아래)일 때 강등까지 남은 점수, 아니면 null */
    pointsToDemote: number | null
    /** 다음 칸(맨 위면 null) */
    nextRung: number | null
}

/** NTRP 차 → 점수(P). `|| 0`은 -0을 지운다 */
const toPoints = (ntrp: number) => Math.round((ntrp / STEP_WIDTH) * 100) || 0

/** 값 + 지키고 있는 칸 → 티어·단계·점수. 기록이 없는 자리(예시)는 `rungOf(rating)`을 넘긴다. */
export function getTierProgress(rating: number, rung: number): TierProgress {
    const isTop = rung >= TOP_RUNG
    const raw = toPoints(rating - rungFloor(rung))
    // 상한은 99로 자른다 → 100 도달은 곧 승급. 챌린저는 자르지 않는다
    const points = isTop ? Math.max(raw, 0) : Math.min(Math.max(raw, 0), 99)
    return {
        rung,
        tier: tierOfRung(rung),
        step: stepOfRung(rung),
        label: rungLabel(rung),
        points,
        pointsToPromote: isTop ? 0 : 100 - points,
        // 하한 아래(반올림해 1P 이상)일 때만 — 3자리로 반올림한 캐시 값이 경계에서 흔들려도 켜지지 않는다
        pointsToDemote: raw < 0 ? Math.max(DEMOTION_BUFFER_POINTS + raw, 1) : null,
        nextRung: isTop ? null : rung + 1,
    }
}

/** 어느 시점의 값과 그때 지키던 칸 */
export type RatingAt = { rating: number; rung: number }

export type TierDelta = {
    fromRung: number
    toRung: number
    /** **실제로 움직인 양**(P) — 완충 중에 져도 줄어든 만큼 보인다(0P에 묶인 점수의 차가 아니다) */
    pointDelta: number
    promoted: boolean
    demoted: boolean
}

/** 게임 전·후 → 칸 변동 + 움직인 점수. 칸이 바뀌면 `promoted`/`demoted`로 말한다. */
export function getTierDelta(before: RatingAt, after: RatingAt): TierDelta {
    return {
        fromRung: before.rung,
        toRung: after.rung,
        pointDelta: toPoints(after.rating - before.rating),
        promoted: after.rung > before.rung,
        demoted: after.rung < before.rung,
    }
}
