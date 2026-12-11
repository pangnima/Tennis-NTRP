import { PROVISIONAL_THRESHOLD } from './constants'

// 잠정기 여부 (확정 경기 수가 임계 미만이면 아직 정착되지 않은 레이팅).
export function isProvisional(matchesPlayed: number): boolean {
    return matchesPlayed < PROVISIONAL_THRESHOLD
}

/**
 * 표시/분석에 쓸 유효 NTRP — 개인경기 기반 진화값(personalNtrp)이 있으면 그것을, 없으면 가입 시드(ntrp)를 쓴다.
 * 0/미설정(게스트)은 시드 그대로 반환.
 */
export function effectiveNtrp(u: { ntrp: number; personalNtrp?: number }): number {
    return u.personalNtrp != null && u.personalNtrp > 0 ? u.personalNtrp : u.ntrp
}

/**
 * NTRP 숫자 표시 — 자릿수는 둘뿐이다: 가입 때 고른 값·비회원 값·게임의 스냅샷은 1자리(「3.5」),
 * **경기로 움직이는 내 NTRP**(홈의 숫자 셋·통계 머리의 칩)는 2자리(「2.54」 — 한 경기의 변화 ±0.03이 보인다).
 * 화면은 이 값을 「레이팅」이라 부르지 않는다(숫자 = NTRP · 구간 이름 = 티어와 단계 「골드 중」 · 그 단계 안 위치 = 점수 P). 랭킹은 숫자 없이 티어 + 점수만 보인다.
 */
export function formatNtrp(value: number, digits = 1): string {
    return value.toFixed(digits)
}
