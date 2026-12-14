/**
 * ntrp.me 서비스 워커 — PWA 1단계(홈 화면 설치 + 전체 화면 실행).
 *
 * 하는 일은 설치 조건을 채우는 것뿐이다: 등록된 워커와 fetch 핸들러가 있으면 브라우저가
 * 「홈 화면에 추가」를 앱 설치로 다루고, 새 배포가 나가면 옛 워커가 자리를 비운다.
 *
 * **아무 요청도 가로채지 않고, 캐시도 두지 않는다.**
 * 화면은 Next의 RSC 내비게이션이고 로그인 콜백(`/auth/`)·서버 액션·Supabase 요청이 같은 출처로 오간다 —
 * 응답을 캐시해 돌려주면 옛 HTML·payload를 받아 화면 이동이나 로그인이 어긋난다.
 * 오프라인 화면·정적 자산 캐시는 필요해질 때(2단계 푸시와 함께) 따로 설계한다.
 */

self.addEventListener('install', () => {
    self.skipWaiting()
})

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim())
})

// 가로채지 않는다 — respondWith()를 부르지 않으면 브라우저가 평소대로 네트워크로 보낸다.
self.addEventListener('fetch', () => {})
