/**
 * ntrp.me 서비스 워커 — PWA 1단계(홈 화면 설치 + 전체 화면 실행) + 2단계(휴대폰 알림 = 웹 푸시).
 *
 * 1단계: 설치 조건을 채운다 — 등록된 워커와 fetch 핸들러가 있으면 브라우저가 「홈 화면에 추가」를 앱 설치로 다루고,
 * 새 배포가 나가면 옛 워커가 자리를 비운다.
 *
 * **아무 요청도 가로채지 않고, 캐시도 두지 않는다.**
 * 화면은 Next의 RSC 내비게이션이고 로그인 콜백(`/auth/`)·서버 액션·Supabase 요청이 같은 출처로 오간다 —
 * 응답을 캐시해 돌려주면 옛 HTML·payload를 받아 화면 이동이나 로그인이 어긋난다.
 *
 * 2단계(0129): 서버(`/api/push/dispatch`)가 보낸 한 벌 `{ title, body, url, tag }`(`lib/notifications/push.ts`의
 * `PushMessage` — 키를 바꾸면 여기도 고친다)를 알림으로 띄우고, 누르면 `url`(알림을 읽음으로 바꾸고 목적지로 보내는 주소)을 연다.
 */

self.addEventListener('install', () => {
    self.skipWaiting()
})

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim())
})

// 가로채지 않는다 — respondWith()를 부르지 않으면 브라우저가 평소대로 네트워크로 보낸다.
self.addEventListener('fetch', () => {})

const FALLBACK_URL = '/me/notifications'

self.addEventListener('push', (event) => {
    let data = {}
    try {
        data = event.data ? event.data.json() : {}
    } catch {
        data = {}
    }
    const title = typeof data.title === 'string' && data.title ? data.title : 'ntrp.me'
    const tag = typeof data.tag === 'string' && data.tag ? data.tag : undefined
    event.waitUntil(
        self.registration.showNotification(title, {
            body: typeof data.body === 'string' ? data.body : '',
            icon: '/icons/icon-192x192.png',
            lang: 'ko',
            // 같은 묶음(같은 상대의 쪽지 · 같은 글의 댓글)은 앞의 알림을 바꿔 달고, 바꿔 달 때도 다시 울린다
            tag,
            renotify: tag !== undefined,
            data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : FALLBACK_URL },
        }),
    )
})

self.addEventListener('notificationclick', (event) => {
    event.notification.close()
    const path = (event.notification.data && event.notification.data.url) || FALLBACK_URL
    const url = new URL(path, self.location.origin).href
    event.waitUntil(
        (async () => {
            // 앱이 열려 있으면 그 창을 앞으로 가져와 옮기고, 없으면 새로 연다
            const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
            for (const client of windows) {
                if (new URL(client.url).origin !== self.location.origin) continue
                try {
                    const focused = await client.focus()
                    await (focused || client).navigate(url)
                    return
                } catch {
                    // 이 워커가 맡지 않은 창이면 navigate가 거절된다 — 새 창으로
                }
            }
            await self.clients.openWindow(url)
        })(),
    )
})
