import type { NotificationType } from '@/types'

/**
 * 「받을 알림」(0162, 오너 결정 12-27) — 휴대폰 알림을 **묶음마다** 끈다.
 *
 * - **끌 수 있는 것은 여섯 묶음뿐**이다. 매칭 진행 알림(신청 · 승인 · 변경 · 내일 매칭 · 경기 종료 · 정산 · 삭제 · 확정 …)과
 *   클럽 가입 신청 · 내 자격 변경은 늘 온다 — 놓치면 일정이 어긋나거나 기록이 틀린 채 확정된다.
 * - **끄는 것은 휴대폰 알림뿐**이다. 알림 목록(헤더의 종)에는 그대로 쌓인다. 주간 리포트만은 끄면 쌓지도 않는다
 *   (그 알림은 처음부터 「받는 회원에게만 쌓는다」 — `lib/reports/weekly-send.ts`).
 * - 설정은 **계정마다 하나**다(기기마다 켜고 끄는 것은 「이 기기 알림」).
 *
 * 타입 → 묶음의 표는 DB `notification_push_group`의 거울이다 — 고치면 둘 다 고친다(`prefs.test.ts`가 마이그레이션 글자와 대조한다).
 * 타입마다 언제 · 누구에게 가는지는 `docs/notifications.md`.
 */
type PushGroup = { key: string; label: string; hint: string; types: readonly NotificationType[] }

export const PUSH_GROUPS = [
    { key: 'comments', label: '댓글', hint: '내 글과 매칭의 새 댓글 · 답글', types: ['match_commented', 'post_commented'] },
    { key: 'messages', label: '쪽지', hint: '새 쪽지', types: ['message_received'] },
    { key: 'games', label: '경기 기록', hint: '내가 뛴 경기의 기록 · 수정 · 삭제', types: ['game_recorded', 'game_updated', 'game_deleted'] },
    { key: 'report', label: '주간 리포트', hint: '월요일 아침의 지난주 전적 — 끄면 알림 목록에도 쌓이지 않습니다', types: ['weekly_report'] },
    { key: 'friends', label: '친구', hint: '친구 요청 · 친구가 됐습니다', types: ['friend_requested', 'friend_accepted'] },
    { key: 'clubs', label: '클럽 소식', hint: '내 클럽의 새 공지 · 새 매칭', types: ['club_notice', 'club_match'] },
] as const satisfies readonly PushGroup[]

export type PushGroupKey = (typeof PUSH_GROUPS)[number]['key']

export const PUSH_GROUP_KEYS: readonly PushGroupKey[] = PUSH_GROUPS.map((g) => g.key)

export function isPushGroupKey(value: unknown): value is PushGroupKey {
    return typeof value === 'string' && (PUSH_GROUP_KEYS as readonly string[]).includes(value)
}

/** 그 타입이 속한 묶음 — 여섯 묶음 밖(끌 수 없는 알림)은 null */
export function pushGroupOf(type: string): PushGroupKey | null {
    return PUSH_GROUPS.find((g) => (g.types as readonly string[]).includes(type))?.key ?? null
}

/** DB가 준 배열 → 아는 키만(모르는 값 · 겹친 값은 버린다). 표의 순서로 돌려준다 */
export function parseMutedGroups(raw: unknown): PushGroupKey[] {
    if (!Array.isArray(raw)) return []
    return PUSH_GROUP_KEYS.filter((key) => raw.includes(key))
}

/** 화면에 세울 묶음 — 클럽이 닫힌 배포는 「클럽 소식」을 말하지 않는다(닫아 둔 기능을 설정이 먼저 말하지 않게) */
export function visiblePushGroups(clubsOpen: boolean): readonly (typeof PUSH_GROUPS)[number][] {
    return PUSH_GROUPS.filter((g) => clubsOpen || g.key !== 'clubs')
}

/** 스위치를 바꾼 뒤의 한 줄 — 화면이 그대로인 성공이라 토스트로 알린다 */
export function pushGroupNotice(key: PushGroupKey, muted: boolean): string {
    const label = PUSH_GROUPS.find((g) => g.key === key)?.label ?? ''
    return muted ? `${label} 알림을 받지 않습니다` : `${label} 알림을 받습니다`
}

/** 한 묶음을 켜고 끈 뒤의 목록 — 함수형 갱신에 쓴다(연달아 누른 두 스위치가 서로를 덮지 않게) */
export function withGroupMuted(muted: readonly PushGroupKey[], key: PushGroupKey, next: boolean): PushGroupKey[] {
    const rest = muted.filter((k) => k !== key)
    return parseMutedGroups(next ? [...rest, key] : rest)
}
