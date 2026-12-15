import { pushSupport, type PushSupport, type PushTarget } from './push'

/**
 * 브라우저 쪽 웹 푸시 도우미(PWA 2단계) — 클라이언트 컴포넌트만 부른다(window·navigator를 읽는다).
 * 공개 키는 빌드 때 박힌다(`NEXT_PUBLIC_VAPID_PUBLIC_KEY`) — 없으면 켜기 화면을 그리지 않는다.
 */
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ''

/**
 * 앱을 열 때 한 번(탭마다) 구독을 서버와 맞췄다는 표시(`PushSync`). 「이 기기 알림」을 방금 켠 탭도 남긴다 —
 * 켜기가 이미 맞췄으므로, 다시 그려진 레이아웃이 붙인 `PushSync`가 같은 요청을 또 보내지 않게.
 */
export const PUSH_SYNCED_KEY = 'push-synced'

/** 홈 화면에 설치한 앱으로 열려 있는가(주소창 없는 전체 화면) */
export function isStandalone(): boolean {
    const nav = navigator as Navigator & { standalone?: boolean }
    return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

export function detectPushSupport(): PushSupport {
    const nav = navigator
    const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)
    return pushSupport({
        serviceWorker: 'serviceWorker' in nav,
        pushManager: 'PushManager' in window,
        notification: 'Notification' in window,
        ios,
        standalone: isStandalone(),
        permission: 'Notification' in window ? Notification.permission : null,
    })
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
    const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
    const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
    const out = new Uint8Array(new ArrayBuffer(raw.length))
    for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i)
    return out
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array): boolean {
    if (!a || a.byteLength !== b.length) return false
    const view = new Uint8Array(a)
    return view.every((v, i) => v === b[i])
}

export function toPushTarget(sub: PushSubscription): PushTarget | null {
    const json = sub.toJSON()
    const p256dh = json.keys?.p256dh
    const auth = json.keys?.auth
    return json.endpoint && p256dh && auth ? { endpoint: json.endpoint, p256dh, auth } : null
}

/** 워커 등록(개발 모드에서도 — 켜는 순간에만) → 준비될 때까지. 운영 빌드는 이미 등록돼 있어(`ServiceWorkerRegister`) 바로 돌아온다 */
async function registration(): Promise<ServiceWorkerRegistration> {
    const existing = await navigator.serviceWorker.getRegistration('/')
    if (existing?.active) return existing
    if (!existing) await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    return navigator.serviceWorker.ready
}

/** 다른 공개 키로 만든 구독(키를 바꾼 뒤)은 쓸 수 없어 버린다 */
async function usable(sub: PushSubscription | null): Promise<PushSubscription | null> {
    if (!sub) return null
    if (sameKey(sub.options.applicationServerKey, keyBytes(VAPID_PUBLIC_KEY))) return sub
    await sub.unsubscribe().catch(() => false)
    return null
}

/**
 * 지금 이 브라우저의 구독 — 없으면 null. 다른 공개 키로 만든 구독은 버린다.
 * 켜지 않은 기기에서 워커를 새로 등록하지 않는다.
 */
export async function currentSubscription(): Promise<PushSubscription | null> {
    if (!('serviceWorker' in navigator)) return null
    const reg = await navigator.serviceWorker.getRegistration('/')
    return usable((await reg?.pushManager.getSubscription()) ?? null)
}

/**
 * 권한을 묻고(처음이면) 구독을 만든다 — 사용자가 누른 버튼에서만 부른다(브라우저가 그때만 묻게 한다).
 * 이미 허용했으면 묻지 않고, 이 브라우저에 쓸 수 있는 구독이 남아 있으면(끄기는 브라우저의 구독을 지우지 않는다)
 * 푸시 서버에 다시 가지 않고 그것을 쓴다 — 다시 켜기가 빠른 이유다.
 */
export async function subscribePush(): Promise<PushSubscription | 'denied'> {
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
    if (permission !== 'granted') return 'denied'
    const reg = await registration()
    const existing = await usable(await reg.pushManager.getSubscription())
    if (existing) return existing
    return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) })
}
