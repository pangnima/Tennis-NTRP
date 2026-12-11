import { describe, expect, it } from 'vitest'
import { lineHits } from '@/lib/design/testing/source-files'
import { SIGNUP_NTRP_OPTIONS } from '@/lib/profile/signup-fields'
import { DEFAULT_RATING, MIN_RATING } from './constants'
import {
    DEMOTION_BUFFER, STEP_WIDTH, TIER_ORDER, TOP_RUNG,
    cachedRung, getTierDelta, getTierProgress, nextRung, rungLabel, rungOf, stepOfRung, tierOfRung,
} from './tier'

/** 점수(P) → NTRP */
const P = (points: number) => (points / 100) * STEP_WIDTH
/** 「골드 2」의 하한 — 티어 3 × 3 + 단계 1 = 칸 10 */
const GOLD_MID = 10
const floorOf = (rung: number) => 0.75 + rung * STEP_WIDTH
/** 기록이 없는 값(가입 값·예시)의 티어·단계·점수 — 값의 칸으로 본다 */
const fresh = (rating: number) => getTierProgress(rating, rungOf(rating))
const tierOf = (rating: number) => tierOfRung(rungOf(rating))
/** 칸을 모르는 전·후(값의 칸) */
const at = (rating: number) => ({ rating, rung: rungOf(rating) })

describe('가입 값과 사다리의 맞물림', () => {
    it('가입 선택지 일곱은 차례로 아이언~마스터의 「2단계 50P」다', () => {
        SIGNUP_NTRP_OPTIONS.forEach((option, i) => {
            const p = fresh(Number(option))
            expect(p.tier, option).toBe(TIER_ORDER[i])
            expect(p.step, option).toBe(1)
            expect(p.points, option).toBe(50)
            expect(p.pointsToPromote, option).toBe(50)
        })
    })

    it('기본값은 「골드 2 50P」', () => {
        const p = fresh(DEFAULT_RATING)
        expect(p.label).toBe('골드 2')
        expect(p.points).toBe(50)
    })

    it('값의 바닥(1.0)은 「아이언 2 50P」 — 「아이언 1」는 나오지 않는다', () => {
        expect(fresh(MIN_RATING).label).toBe('아이언 2')
        expect(rungOf(MIN_RATING)).toBe(1)
    })
})

describe('rungOf - 값의 칸', () => {
    it('티어 경계는 가입 값의 한가운데(x.25 · x.75)', () => {
        expect(tierOf(2.24)).toBe('silver')
        expect(tierOf(2.25)).toBe('gold')
        expect(tierOf(2.74)).toBe('gold')
        expect(tierOf(2.75)).toBe('platinum')
        expect(tierOf(4.24)).toBe('master')
        expect(tierOf(4.25)).toBe('challenger')
    })

    it('한 티어는 1·2·3 세 칸(칸마다 NTRP 0.167)', () => {
        expect(rungLabel(rungOf(2.3))).toBe('골드 1')
        expect(rungLabel(rungOf(2.5))).toBe('골드 2')
        expect(rungLabel(rungOf(2.7))).toBe('골드 3')
        expect(rungLabel(rungOf(2.76))).toBe('플래티넘 1')
    })

    it('칸의 경계값은 위 칸에 든다(부동소수점에 흔들리지 않는다)', () => {
        for (let rung = 1; rung <= TOP_RUNG; rung++) expect(rungOf(floorOf(rung)), String(rung)).toBe(rung)
    })

    it('챌린저는 단계가 없는 맨 위 칸', () => {
        expect(rungOf(4.25)).toBe(TOP_RUNG)
        expect(rungOf(7)).toBe(TOP_RUNG)
        expect(stepOfRung(TOP_RUNG)).toBeNull()
        expect(rungLabel(TOP_RUNG)).toBe('챌린저')
        expect(tierOfRung(TOP_RUNG)).toBe('challenger')
    })
})

describe('nextRung - 승급은 경계에서, 강등은 완충 아래에서', () => {
    it('지난 칸이 없으면 값의 칸', () => {
        expect(nextRung(null, 2.5)).toBe(GOLD_MID)
        expect(nextRung(undefined, 2.5)).toBe(GOLD_MID)
    })

    it('경계를 넘는 순간 승급한다', () => {
        expect(nextRung(GOLD_MID, floorOf(GOLD_MID + 1))).toBe(GOLD_MID + 1)
    })

    it('경계 아래로 내려가도 완충(40P) 안이면 칸을 지킨다', () => {
        const floor = floorOf(GOLD_MID)
        expect(nextRung(GOLD_MID, floor - P(1))).toBe(GOLD_MID)
        expect(nextRung(GOLD_MID, floor - P(39))).toBe(GOLD_MID)
        expect(nextRung(GOLD_MID, floor - DEMOTION_BUFFER)).toBe(GOLD_MID)
    })

    it('완충보다 더 내려가면 값의 칸으로 강등한다 — 아래 칸의 60P 근처', () => {
        const rating = floorOf(GOLD_MID) - P(41)
        expect(nextRung(GOLD_MID, rating)).toBe(GOLD_MID - 1)
        expect(getTierProgress(rating, GOLD_MID - 1).points).toBe(59)
    })

    it('티어 이름이 바뀌는 경계에서도 같은 완충이 선다', () => {
        const platinumLow = rungOf(2.75)
        expect(rungLabel(platinumLow)).toBe('플래티넘 1')
        expect(nextRung(platinumLow, 2.75 - P(30))).toBe(platinumLow)
        expect(rungLabel(nextRung(platinumLow, 2.75 - P(45)))).toBe('골드 3')
    })

    it('한 번에 여러 칸을 넘으면 값의 칸으로 간다(오를 때도 내릴 때도)', () => {
        expect(nextRung(GOLD_MID, 3.0)).toBe(rungOf(3.0))
        expect(nextRung(GOLD_MID, 2.0)).toBe(rungOf(2.0))
    })

    it('챌린저에서도 완충 아래로 내려가야 마스터 3', () => {
        expect(nextRung(TOP_RUNG, 4.25 - P(40))).toBe(TOP_RUNG)
        expect(rungLabel(nextRung(TOP_RUNG, 4.25 - P(41)))).toBe('마스터 3')
    })
})

describe('getTierProgress - 점수', () => {
    it('칸의 하한 = 0P, 상한 직전 = 99P(100P는 곧 다음 칸 0P)', () => {
        expect(fresh(floorOf(GOLD_MID)).points).toBe(0)
        expect(fresh(floorOf(GOLD_MID + 1) - 0.0001).points).toBe(99)
        expect(fresh(floorOf(GOLD_MID + 1)).points).toBe(0)
    })

    it('다음 칸과 남은 점수를 함께 돌려준다', () => {
        const p = fresh(floorOf(GOLD_MID) + P(84))
        expect(p.points).toBe(84)
        expect(p.pointsToPromote).toBe(16)
        expect(p.nextRung).toBe(GOLD_MID + 1)
        expect(p.pointsToDemote).toBeNull()
    })

    it('완충 중이면 점수는 0P에 서고 강등까지 남은 점수를 말한다', () => {
        const p = getTierProgress(floorOf(GOLD_MID) - P(15), GOLD_MID)
        expect(p.label).toBe('골드 2')
        expect(p.points).toBe(0)
        expect(p.pointsToPromote).toBe(100)
        expect(p.pointsToDemote).toBe(25)
    })

    it('3자리로 반올림한 캐시 값이 경계에서 흔들려도 완충 중으로 읽지 않는다', () => {
        // 실제 값 2.5834(골드 3 0P)가 2.583으로 저장되면 하한(2.58333…)보다 0.2P 아래다
        const p = getTierProgress(2.583, GOLD_MID + 1)
        expect(p.points).toBe(0)
        expect(p.pointsToDemote).toBeNull()
        // 실제 값 2.74996(골드 3 99P)이 2.750으로 저장돼도 칸은 그대로 — 점수는 99P에 선다
        expect(getTierProgress(2.75, GOLD_MID + 1).points).toBe(99)
    })

    it('챌린저는 위가 열려 있다 — 점수가 100을 넘고 다음 칸이 없다', () => {
        const p = fresh(4.25 + P(230))
        expect(p.tier).toBe('challenger')
        expect(p.step).toBeNull()
        expect(p.points).toBe(230)
        expect(p.pointsToPromote).toBe(0)
        expect(p.nextRung).toBeNull()
    })
})

describe('getTierDelta - 게임 한 판의 변동', () => {
    it('같은 칸 안에서는 움직인 점수만', () => {
        const d = getTierDelta(at(2.5), at(2.5 + P(17)))
        expect(d.pointDelta).toBe(17)
        expect(d.promoted).toBe(false)
        expect(d.demoted).toBe(false)
    })

    it('칸이 바뀌면 승급·강등으로 말한다', () => {
        expect(getTierDelta(at(2.74), at(2.76)).promoted).toBe(true)
        expect(getTierDelta(at(2.76), at(2.74)).demoted).toBe(true)
    })

    it('완충 중에 져도 줄어든 만큼 보인다 — 칸은 그대로, 점수는 실제 변동', () => {
        const floor = floorOf(GOLD_MID)
        const d = getTierDelta({ rating: floor + P(3), rung: GOLD_MID }, { rating: floor - P(14), rung: GOLD_MID })
        expect(d.demoted).toBe(false)
        expect(d.pointDelta).toBe(-17)
    })
})

describe('cachedRung - 캐시로 읽는 칸', () => {
    it('저장된 칸이 있으면 그 칸(완충 중이면 값의 칸보다 위)', () => {
        const rating = floorOf(GOLD_MID) - P(15)
        expect(rungOf(rating)).toBe(GOLD_MID - 1)
        expect(cachedRung(rating, GOLD_MID)).toBe(GOLD_MID)
    })

    it('칸이 아직 없으면(백필 전) 값의 칸', () => {
        expect(cachedRung(2.5, null)).toBe(GOLD_MID)
        expect(cachedRung(2.5, undefined)).toBe(GOLD_MID)
    })
})

describe('지킴이 - 값만으로 칸을 만드는 자리', () => {
    // 회원의 티어는 지키고 있는 칸(재생 결과 · 캐시)에서 읽는다. 값에서 다시 만들면 강등 완충 중인 회원이 화면마다 다른 티어로 보인다.
    // 허용: 규칙·재생(시작 칸)과, 기록이 없는 예시 조각(랜딩·가이드).
    const ALLOWED = [
        'lib/rating/tier.ts',
        'lib/rating/personal-rating.ts',
        'lib/guide/ntrp-example.ts',
        'components/landing/rating-tile.tsx',
        'components/guide/guide-preview.tsx',
    ]

    it('rungOf는 허용 목록 밖에서 부르지 않는다', () => {
        expect(lineHits(/\brungOf\(/, { skip: ALLOWED, comments: false })).toEqual([])
    })
})
