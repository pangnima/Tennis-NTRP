'use client'

import { useSyncExternalStore } from 'react'

import { canInstallNow, subscribeInstallPrompt } from '@/lib/pwa/install-prompt'
import { installMode, isIosSafari, type InstallMode } from '@/lib/pwa/install'
import { standaloneNow, subscribeStandalone, subscribeTouch, touchNow } from '@/lib/pwa/display'

/** 기기에서만 아는 값 — 서버 그림과 첫 그림은 `null`(아직 모른다)이라 그리는 것이 없다 */
const unknown = (): null => null
const never = () => () => {}
const iosSafariNow = () => isIosSafari(navigator)

/** 홈 화면에 추가한 앱으로 열려 있는가 — null = 아직 모른다(첫 그림 · 서버 그림) */
export function useStandalone(): boolean | null {
    return useSyncExternalStore<boolean | null>(subscribeStandalone, standaloneNow, unknown)
}

/** 손가락으로 누르는 기기인가 — null = 아직 모른다 */
export function useIsTouch(): boolean | null {
    return useSyncExternalStore<boolean | null>(subscribeTouch, touchNow, unknown)
}

/**
 * 이 기기에서 [앱 설치]가 무엇을 하는가(판정은 `lib/pwa/install.ts`의 `installMode`).
 * `null` = 아직 모른다 · `hidden` = 그릴 것이 없다(이미 설치한 앱 · 설치할 길이 없는 브라우저).
 * 설치 창을 줄 수 있는 브라우저인지는 `beforeinstallprompt`가 왔는지로만 알 수 있고, 그 이벤트는 브라우저에서만 온다 —
 * 그래서 첫 그림에는 아무것도 그리지 않고, 이벤트가 오면 `subscribeInstallPrompt`가 다시 그린다.
 */
export function useInstallMode(): InstallMode | null {
    const canPrompt = useSyncExternalStore(subscribeInstallPrompt, canInstallNow, () => false)
    const standalone = useStandalone()
    const iosSafari = useSyncExternalStore<boolean | null>(never, iosSafariNow, unknown)
    if (standalone === null || iosSafari === null) return null
    return installMode({ standalone, iosSafari, canPrompt })
}
