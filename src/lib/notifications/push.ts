import type { Notification, NotificationType } from '@/types'

import { IOS_INSTALL_STEPS } from '@/lib/pwa/install'

import { notificationLabel, notificationTitleLine } from './labels'

/**
 * 웹 푸시(PWA 2단계, 0129)의 순수 규칙 — 무엇을 울리고, 무슨 글자로, 누르면 어디로 가는가.
 *
 * 타입 단위로는 **24종**이 대상이다(오너 결정 12-14 · 0135의 매칭 변경·경기 종료 · 0137의 매칭 확정·경기 기록 셋 · 0139의 주간 리포트 · 0144의 친구 요청·수락 · 0151의 클럽 넷).
 * 그중 경기 기록·수정·삭제는 **매칭 없이 적는 개인 기록**만 울리고(함께 친 사람의 전적·레이팅이 바뀌는 일),
 * 매칭 보드는 **매칭당 첫 스코어 한 번**만 울린다 — 한 번의 저장에 게임 4줄이 들어가도 폭탄이 되지 않는다.
 * 그 판단이 `isPushNotification`이고, DB `is_push_notification(type, match_id, payload)`(0137)이 그 거울이다.
 * 타입 목록은 DB `is_push_type`(0151)의 거울 — 고치면 둘 다 고친다(`push.test.ts`가 마이그레이션 글자와 대조한다).
 * 참가·나감은 알림 목록에만 남는다. 타입마다 언제·누구에게 가는지는 `docs/notifications.md`.
 */
export const PUSH_TYPES = [
    'message_received', 'post_commented', 'match_commented',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_added',
    'match_tomorrow', 'match_settlement', 'match_deleted',
    'match_updated', 'match_ended', 'match_confirmed',
    'game_recorded', 'game_updated', 'game_deleted',
    'weekly_report', 'friend_requested', 'friend_accepted',
    'club_applied', 'club_role', 'club_notice', 'club_match',
] as const satisfies readonly NotificationType[]

export type PushType = (typeof PUSH_TYPES)[number]

export function isPushType(type: string): type is PushType {
    return (PUSH_TYPES as readonly string[]).includes(type)
}

/**
 * 알림 한 건이 기기로 울릴 일인가 — DB `is_push_notification`의 거울(0137).
 * - 매칭이 없는(개인 기록) 알림은 그대로 울린다
 * - 매칭 보드의 `game_recorded`는 첫 스코어(`payload.firstScore`)에만, 매칭 게임의 수정·삭제는 울리지 않는다
 * - 나머지 타입은 매칭이 있어도 그대로 울린다
 */
export function isPushNotification(n: Pick<Notification, 'type' | 'matchId' | 'payload'>): boolean {
    if (!isPushType(n.type)) return false
    if (n.matchId === null) return true
    if (n.type === 'game_recorded') return n.payload.firstScore === true
    if (n.type === 'game_updated' || n.type === 'game_deleted') return false
    return true
}

/** 서비스 워커(`public/sw.js`)가 받는 한 벌 — 키를 바꾸면 워커도 함께 고친다 */
export type PushMessage = {
    title: string
    body: string
    /** 누르면 열 주소 — 알림을 읽음으로 바꾸고 목적지로 보내는 라우트 */
    url: string
    /**
     * 기기의 알림 묶음 키 — 같은 키의 새 알림은 앞의 것을 **바꿔 단다**(쌓이지 않는다).
     * 쪽지는 상대마다 · 글 댓글은 글마다 · 매칭 댓글은 매칭마다 하나, 나머지는 알림 하나마다.
     */
    tag: string
}

/** 푸시가 남아 있는 시간(초) — 기기가 하루 넘게 꺼져 있었으면 버린다(「내일 매칭」이 모레 울리지 않게) */
export const PUSH_TTL_SECONDS = 24 * 60 * 60

/** 알림을 누르면 여는 주소 — 읽음으로 바꾼 뒤 `notificationHref`로 보낸다 */
export function notificationOpenPath(id: string): string {
    return `/me/notifications/open/${id}`
}

type PushSource = Pick<Notification, 'id' | 'type' | 'payload' | 'matchId' | 'actorUserId'>

function pushTag(n: PushSource): string {
    if (n.type === 'message_received' && n.actorUserId) return `message-${n.actorUserId}`
    if (n.type === 'post_commented' && n.payload.postId) return `post-${n.payload.postId}`
    if (n.type === 'match_commented' && n.matchId) return `match-comment-${n.matchId}`
    return `notification-${n.id}`
}

/**
 * 알림 한 건 → 푸시 한 벌. 글자는 알림 목록과 같은 출처(`labels.ts`)다 — 화면과 휴대폰이 다른 말을 하지 않는다.
 * 매칭·글 한 줄(「12.05(토) 10:00~12:00 · 코트 · 남복」)이 있으면 본문 아래 둘째 줄로 붙인다.
 * **쪽지 본문은 싣지 않는다** — 잠금 화면에 남이 볼 수 있다(오너 결정 12-14). `payload`에도 본문이 없다.
 */
export function buildPushMessage(n: PushSource): PushMessage {
    const { title, body } = notificationLabel(n)
    const line = notificationTitleLine(n.payload)
    return {
        title,
        body: line ? `${body}\n${line}` : body,
        url: notificationOpenPath(n.id),
        tag: pushTag(n),
    }
}

/** 발송 라우트가 받는 id 묶음의 상한 — DB `get_push_jobs`와 같다 */
export const PUSH_JOB_LIMIT = 500

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 트리거가 보낸 본문 `{ ids: [...] }`에서 알림 id만 고른다(모양이 틀리면 빈 배열, 겹치면 한 번) */
export function parsePushDispatchBody(body: unknown): string[] {
    if (typeof body !== 'object' || body === null || !('ids' in body)) return []
    const ids = (body as { ids: unknown }).ids
    if (!Array.isArray(ids)) return []
    const valid = ids.filter((id): id is string => typeof id === 'string' && UUID_RE.test(id))
    return [...new Set(valid)].slice(0, PUSH_JOB_LIMIT)
}

/** 푸시 서버가 「이 구독은 없다」고 답한 상태 — 그 endpoint는 지운다(브라우저가 권한을 거둔 경우) */
export function isGoneStatus(status: number | undefined): boolean {
    return status === 404 || status === 410
}

/** 기기 하나의 구독 — 브라우저가 준 그대로(`PushSubscription.toJSON()`의 endpoint · keys) */
export type PushTarget = { endpoint: string; p256dh: string; auth: string }

/** `get_push_jobs`의 `subscriptions`(jsonb 배열)에서 모양이 맞는 것만 */
export function parsePushTargets(value: unknown): PushTarget[] {
    if (!Array.isArray(value)) return []
    return value.filter((v): v is PushTarget =>
        typeof v === 'object' && v !== null &&
        typeof (v as PushTarget).endpoint === 'string' &&
        typeof (v as PushTarget).p256dh === 'string' &&
        typeof (v as PushTarget).auth === 'string')
}

// ── 이 기기(브라우저) — 화면이 켜기 스위치를 그릴지 정한다 ─────────────────────────

/**
 * 이 기기에서 휴대폰 알림을 켤 수 있는가.
 * - `unsupported` 브라우저가 웹 푸시를 모른다
 * - `ios_install` 아이폰·아이패드의 사파리 탭 — **홈 화면에 추가한 앱에서만** 받는다(iOS 16.4+)
 * - `denied` 이 사이트의 알림을 브라우저에서 막았다(설정에서 풀어야 한다 — 화면이 다시 물을 수 없다)
 * - `ready` 켤 수 있다
 */
export type PushSupport = 'unsupported' | 'ios_install' | 'denied' | 'ready'

export type PushEnvironment = {
    serviceWorker: boolean
    pushManager: boolean
    notification: boolean
    ios: boolean
    standalone: boolean
    permission: 'default' | 'granted' | 'denied' | null
}

export function pushSupport(env: PushEnvironment): PushSupport {
    if (env.ios && !env.standalone) return 'ios_install'
    if (!env.serviceWorker || !env.pushManager || !env.notification) return 'unsupported'
    if (env.permission === 'denied') return 'denied'
    return 'ready'
}

/**
 * 아이폰에서 설치하는 순서 한 줄 — 설치한 앱은 사파리와 로그인이 따로라 다시 로그인해야 한다.
 * 문구의 정본은 설치 쪽(`lib/pwa/install.ts`의 `IOS_INSTALL_STEPS`·`IOS_INSTALL_GUIDE`)이다 — 화면이 갈리지 않게 여기서 다시 내보낸다.
 */
export { IOS_INSTALL_STEPS }

/** 켤 수 없는 기기의 한 줄 — 스위치 대신 이유와 할 일을 말한다 */
export const PUSH_BLOCKED_TEXT: Record<Exclude<PushSupport, 'ready'>, string> = {
    unsupported: '이 브라우저는 휴대폰 알림을 받지 못합니다. 크롬·엣지·삼성 인터넷에서, 아이폰은 홈 화면에 추가한 앱에서 켤 수 있습니다.',
    ios_install: `아이폰·아이패드는 홈 화면에 추가한 앱에서만 알림을 받습니다. ${IOS_INSTALL_STEPS}`,
    denied: '이 사이트의 알림이 브라우저에서 막혀 있습니다. 브라우저(또는 휴대폰) 설정에서 ntrp.me의 알림을 허용한 뒤 다시 켜 주세요.',
}

/**
 * 홈 안내 카드(12-15 오너 결정)를 어떻게 그릴까. **이 기기 알림이 꺼져 있을 때만** 보인다 —
 * 닫으면 그 기기에서는 다시 보이지 않는다. 켤 수 없는 기기(지원 안 함 · 막음)에는 그리지 않는다.
 * - `standalone` **홈 화면에 추가한 앱으로 열었을 때** — 눈에 띄는 [알림 켜기] 배너. 손가락 기기가 아니어도(설치한 PC 앱)
 *   그 자리에서 켜게 한다. 앱 설치를 마치고 처음 여는 순간이 알림을 켤 가장 좋은 자리다.
 * - `enable` 브라우저로 연 휴대폰(손가락 기기) — 같은 카드, 설치할 수 있으면 [앱 설치]도 함께. PC 브라우저는 내 정보 카드만 쓴다
 * - `ios_install` 아이폰 사파리 탭 — 설치 순서를 안내한다(설치한 앱에서 켠다)
 * 공개 키가 없는 배포(출시 전 운영)에는 화면이 카드를 넣지 않는다.
 */
export type HomePushCardMode = 'hidden' | 'enable' | 'ios_install' | 'standalone'

export type HomePushCardInput = {
    support: PushSupport | null
    enabledHere: boolean
    dismissed: boolean
    /** 손가락으로 누르는 기기인가 */
    touch: boolean
    /** 홈 화면에 추가한 앱으로 열려 있는가 */
    standalone: boolean
}

export function homePushCardMode(input: HomePushCardInput): HomePushCardMode {
    const { support, enabledHere, dismissed, touch, standalone } = input
    if (support === null || dismissed) return 'hidden'
    if (support === 'ios_install') return 'ios_install'
    if (support !== 'ready' || enabledHere) return 'hidden'
    if (standalone) return 'standalone'
    return touch ? 'enable' : 'hidden'
}

/**
 * 「이 기기에서 켰다」는 표시 — 쿠키 하나(httpOnly). 값 = `회원 id|endpoint`.
 * 브라우저의 구독은 로그아웃해도 남으므로, **켠 회원**을 쿠키로 기억해 다른 회원이 같은 기기로 로그인해도
 * 그 사람 몫으로 저절로 옮겨지지 않게 한다(본인이 켜야 켜진다). 로그아웃·탈퇴·재설정이면 지운다.
 */
export const PUSH_DEVICE_COOKIE = 'push_device'

export type PushDevice = { userId: string; endpoint: string }

export function encodePushDevice(d: PushDevice): string {
    return `${d.userId}|${d.endpoint}`
}

export function decodePushDevice(value: string | undefined | null): PushDevice | null {
    if (!value) return null
    const at = value.indexOf('|')
    if (at <= 0) return null
    const userId = value.slice(0, at)
    const endpoint = value.slice(at + 1)
    if (!UUID_RE.test(userId) || !endpoint.startsWith('https://')) return null
    return { userId, endpoint }
}
