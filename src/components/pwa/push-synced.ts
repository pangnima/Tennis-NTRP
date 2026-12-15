import { PUSH_SYNCED_KEY } from '@/lib/notifications/push-browser'

/**
 * 「이 탭에서 이 회원의 알림 구독을 이미 맞췄다」 표시(sessionStorage) — **회원마다 따로** 둔다(12-15).
 * 한 탭에서 로그아웃 → 다른 회원으로 로그인하거나, 비밀번호를 바꿔 서버가 구독을 지운 뒤 다시 로그인하면
 * 새 세션에서 한 번 더 맞춰야 한다(`syncPushAction`이 다시 저장해 되살린다). 그래서 로그인 화면 틀(`AuthShell`)이 열리면 모두 지운다.
 */
const JUST_ENABLED_KEY = `${PUSH_SYNCED_KEY}:just-enabled`

function keyOf(userId: string): string {
    return `${PUSH_SYNCED_KEY}:${userId}`
}

/**
 * 이 탭에서 이 회원을 처음 맞추는가 — 처음이면 표시를 남기고 true.
 * 방금 [알림 켜기]로 켰으면(`markPushJustEnabled`) 켜기가 이미 맞췄으니 그 표시를 이 회원의 것으로 바꾸고 false.
 */
export function claimPushSync(userId: string): boolean {
    if (sessionStorage.getItem(JUST_ENABLED_KEY)) {
        sessionStorage.removeItem(JUST_ENABLED_KEY)
        sessionStorage.setItem(keyOf(userId), '1')
        return false
    }
    if (sessionStorage.getItem(keyOf(userId))) return false
    sessionStorage.setItem(keyOf(userId), '1')
    return true
}

/** 켜기가 곧 동기화다 — 다시 그려진 레이아웃의 `PushSync`가 같은 요청을 또 보내지 않게(켜는 쪽은 회원 id를 모른다) */
export function markPushJustEnabled(): void {
    sessionStorage.setItem(JUST_ENABLED_KEY, '1')
}

/** 로그인 화면에서 — 이 탭의 표시를 모두 지운다(다음 로그인에서 다시 맞추게) */
export function clearPushSyncedFlags(): void {
    for (const key of Object.keys(sessionStorage)) {
        if (key === PUSH_SYNCED_KEY || key.startsWith(`${PUSH_SYNCED_KEY}:`)) sessionStorage.removeItem(key)
    }
}
