import type { MetadataRoute } from 'next'

/**
 * PWA 매니페스트 (Next 파일 컨벤션) — `/manifest.webmanifest`로 나가고, 레이아웃이 자동으로 링크한다.
 *
 * 1단계는 **홈 화면에 앱으로 설치 + 주소창 없는 전체 화면**까지다(웹 푸시는 2단계).
 * 설치 조건은 name · short_name · icons(192·512) · start_url · display 다.
 *
 * 색은 화면 토큰과 같은 값이다 — `theme_color`는 안드로이드 상태 표시줄, `background_color`는
 * 실행 직후 스플래시의 바탕(globals.css L1 `--palette-ink-950` = `viewport.themeColor`의 다크 값).
 * 앱의 기본 테마가 다크라(`ThemeProvider defaultTheme`) 둘 다 다크로 둔다.
 * 아이콘은 하드코트 블루(#163a5f) 바탕에 노란 n·테니스공과 흰 베이스라인(`src/app/icon.png` 512에서 만든다).
 * `maskable`은 같은 그림을 `#163a5f` 바탕에 여백을 두어 안전 영역(가운데 80% 원) 안으로 줄인 판이다 —
 * 원형·스퀘어클 마스크에서도 심볼과 베이스라인이 잘리지 않는다(`public/icons/`).
 */
export default function manifest(): MetadataRoute.Manifest {
    return {
        name: 'ntrp.me — 테니스 매칭·경기 기록',
        short_name: 'ntrp.me',
        description: '친 게임의 스코어를 적으면 상대와 결과에 맞춰 내 NTRP가 게임마다 조정되고, 승률·강약점·랭킹이 쌓이는 테니스 기록 서비스',
        lang: 'ko',
        // 앱의 정체(12-23) — `id`를 적지 않으면 `start_url`이 곧 정체라, 아래 주소를 바꾸는 순간 이미 설치한 앱과 다른 앱으로 갈린다.
        // 예전 `start_url: '/'`의 정체와 같은 값을 못 박아 둔다.
        id: '/',
        // 앱은 홈에서 연다(12-23) — 예전 `/`는 로그인 회원에게 프록시의 307(`/` → `/home`)을 진입마다 한 번 더 물렸다(싱가포르 왕복 0.16~0.5초).
        // 로그인하지 않은 기기면 프록시가 `/login?next=/home`으로 보낸다(설치한 앱의 첫 화면은 소개가 아니라 로그인).
        start_url: '/home',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#0b1319',
        background_color: '#0b1319',
        icons: [
            { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-maskable-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
            { src: '/icons/icon-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
    }
}
