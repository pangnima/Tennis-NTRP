'use client'

import { useEffect } from 'react'

// [앱 설치] 버튼의 재료(`beforeinstallprompt`)를 붙잡기 시작한다 — 루트 레이아웃에서 가장 먼저 실리는 이 조각이 불러야
// 하이드레이션 무렵에 온 이벤트를 놓치지 않는다. 모듈을 불러오는 것 자체가 듣기 시작이다.
import '@/lib/pwa/install-prompt'

/**
 * 서비스 워커 등록 — PWA 1단계(홈 화면 설치)의 조건 하나. 화면에는 아무것도 그리지 않는다.
 * 워커는 요청을 가로채지 않고 캐시도 두지 않는다(`public/sw.js`) — 등록 자체가 설치 조건이다.
 * 개발 모드에서는 등록하지 않는다: 로컬에서 옛 워커가 남아 새 빌드의 요청을 흔들지 않게.
 */
export function ServiceWorkerRegister() {
    useEffect(() => {
        if (process.env.NODE_ENV !== 'production') return
        if (!('serviceWorker' in navigator)) return
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
            // 등록 실패는 「홈 화면에 추가」가 앱 설치가 아니라 바로가기가 될 뿐 — 화면에 알리지 않는다.
        })
    }, [])
    return null
}
