import { chipClass, CHIP_NEUTRAL } from '@/components/common/chip-class'

/** 회원 검색 결과 줄의 상태 칩(「추가됨」) — 중립 테두리 + 기본색 글자(상태도 읽어야 하는 값이다) */
export const MEMBER_STATUS_CHIP = chipClass({ className: 'border-border text-foreground' })

/**
 * 「구분」 필 — 경기 결과 목록과 매칭 상세의 참가자 표가 같이 쓴다.
 *   호스트 = 매칭을 만든 사람 · 게스트 = 남이 만든 매칭에 참가한 사람 · 직접 기록 = 매칭 없이 기록한 경기
 * 셋 다 글자는 선명하게 두고 **형태**로 가른다(색 테두리 / 중립 테두리 / 회색 채움) — 흐린 글자로 위계를 만들지 않는다.
 */
export type RoleKind = 'host' | 'guest' | 'direct' | 'nonmember'
/** 비회원(0108) = 계정 없이 명단에 오른 사람 — 「게스트」(남의 매칭에 참가한 **회원**)와 다른 말이다 */
export const ROLE_LABEL: Record<RoleKind, string> = { host: '호스트', guest: '게스트', direct: '직접 기록', nonmember: '비회원' }
const ROLE_TONE: Record<RoleKind, string> = {
    host: 'border-primary/40 text-primary',
    guest: 'border-border text-foreground',
    direct: 'border-transparent bg-muted text-foreground',
    nonmember: 'border-transparent bg-muted text-foreground',
}
export function rolePillClass(role: RoleKind): string {
    return chipClass({ className: ROLE_TONE[role] })
}

/**
 * 「맞음」 칩(12-23 — 매칭 리스트 · 홈 「나에게 맞는 매칭」의 「실력·시간 맞음」). **내가 볼 일**이라 「신청 중」과 같은 눈에 띄는 톤(`spot`)이다 —
 * 둘은 한 줄에 함께 서지 않는다(맞음은 내가 아직 신청하지 않은 매칭에만 단다). 뜻이 달라 이름을 따로 둔다.
 */
export const FIT_CHIP = chipClass({ className: 'border-spot/50 text-spot' })

// NTRP는 이름 옆에 붙는다 — 실력이 곧 그 사람을 고르는 기준이라 이름과 한 덩어리로 읽혀야 한다.
// shrink-0이라 어떤 폭에서도 잘리지 않고, 잘리는 것은 언제나 이름 뒤의 메타(닉네임·라켓)다.
export const NTRP_BADGE = chipClass({ size: 'micro', className: `${CHIP_NEUTRAL} tabular-nums` })

