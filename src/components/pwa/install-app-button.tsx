'use client'

import { Download } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { canInstallNow, promptInstall, subscribeInstallPrompt } from '@/lib/pwa/install-prompt'

/** 이 기기에서 지금 [앱 설치]를 보일 수 있는가 — 서버 그림과 첫 그림은 false(이벤트는 브라우저에서만 온다) */
export function useCanInstall(): boolean {
    return useSyncExternalStore(subscribeInstallPrompt, canInstallNow, () => false)
}

/**
 * [앱 설치] — 설치할 수 있는 기기(안드로이드·PC의 크롬·엣지·삼성 인터넷)에서만 그린다. 누르면 브라우저의 설치 창이 뜬다.
 * 설치하면(`appinstalled`) 사라지고, 설치한 앱(전체 화면) 안에서는 이벤트가 오지 않아 그리지 않는다.
 * 아이폰에는 이 버튼이 없다 — 「공유 → 홈 화면에 추가」 문장이 맡는다.
 */
export function InstallAppButton() {
    const canInstall = useCanInstall()
    if (!canInstall) return null
    return (
        <ActionButton size="sm" onClick={() => void promptInstall()}>
            <Download aria-hidden className="size-3.5" />
            앱 설치
        </ActionButton>
    )
}
