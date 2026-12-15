'use client'

import { InstallAppButton } from '@/components/pwa/install-app-button'
import { useInstallMode } from '@/components/pwa/use-device-mode'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 내 정보의 「앱 설치」 카드(12-15) — 홈 화면에 추가해 앱처럼 열 수 있는 기기에만 선다(판정은 `installMode`).
 * 설치 창을 줄 수 있는 기기(안드로이드·PC 크롬)는 [앱 설치] 한 번으로 OS 설치 창이 뜨고,
 * 아이폰 사파리는 [설치 방법 보기]가 「공유 → 홈 화면에 추가」 순서를 시트로 보여 준다.
 * **알림과 다른 카드**다 — 안드로이드·PC는 설치하지 않아도 알림을 받고, 아이폰만 설치가 알림의 조건이다(그래서 그 문장을 여기서 말한다).
 */
export function InstallAppCard() {
    const mode = useInstallMode()
    if (mode === null || mode === 'hidden') return null

    const ios = mode === 'ios_guide'
    return (
        <div id="install" className={cn(CARD_BASE, 'scroll-mt-4 flex items-center justify-between gap-3 p-5 sm:p-6')}>
            <div className="min-w-0">
                <h2 className={TYPO.h4}>앱 설치</h2>
                <p className={cn(TYPO.caption, 'mt-1 break-keep')}>
                    {ios
                        ? '아이폰·아이패드는 홈 화면에 추가한 앱에서만 휴대폰 알림을 받습니다. 추가해 두면 홈 화면의 아이콘으로 바로 열립니다.'
                        : '홈 화면에 추가하면 주소창 없이 앱처럼 열립니다. 설치하지 않아도 브라우저에서 알림을 받습니다.'}
                </p>
            </div>
            <div className="shrink-0">
                <InstallAppButton />
            </div>
        </div>
    )
}
