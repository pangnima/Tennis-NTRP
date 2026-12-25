import { formatNtrp } from '@/lib/rating/display'
import { cachedRung, rungLabel } from '@/lib/rating/tier'

/**
 * 내 허브(헤더 아바타가 여는 메뉴) 요약의 한 줄 — **경기 기록이 있으면 지키고 있는 티어 칸 「골드 2」, 없으면 가입 값 「NTRP 3.5」**.
 *
 * 셸은 어느 화면에서나 그려지므로 게임을 다시 재생하지 않고 캐시(`users.personal_ntrp` · `personal_step`)를 읽는다.
 * 그래서 **경기로 움직이는 NTRP 숫자(2자리)는 여기 싣지 않는다** — 홈 · 통계는 그 숫자를 그 자리에서 계산하므로
 * 캐시의 숫자를 나란히 두면 두 화면의 값이 갈릴 수 있다(`home-body.tsx`의 주석과 같은 까닭). 칸의 이름은 캐시의 칸 그대로다(랭킹과 같다).
 */
export function hubTierLine(profile: { ntrp: number | null; personal_ntrp: number | null; personal_step: number | null } | null): string | null {
    if (!profile) return null
    if (profile.personal_ntrp != null) return rungLabel(cachedRung(profile.personal_ntrp, profile.personal_step))
    return profile.ntrp != null ? `NTRP ${formatNtrp(profile.ntrp)}` : null
}
