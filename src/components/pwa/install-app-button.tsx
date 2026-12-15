'use client'

import { Download, Share } from 'lucide-react'
import { useState } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { InstallGuideSheet } from '@/components/pwa/install-guide-sheet'
import { useInstallMode } from '@/components/pwa/use-device-mode'
import { promptInstall } from '@/lib/pwa/install-prompt'

/**
 * [앱 설치] — 이 기기에서 설치로 가는 **한 문**이다(홈 안내 카드 · 내 정보 「앱 설치」 카드).
 * - 설치 창을 줄 수 있는 브라우저(안드로이드·PC의 크롬·엣지·삼성 인터넷): 누르면 OS 설치 창이 바로 뜬다(`promptInstall`).
 *   설치를 마치면(`appinstalled`) 사라지고, 설치한 앱 안에서는 애초에 그리지 않는다(판정은 `installMode`).
 * - 아이폰 사파리: 설치를 여는 버튼이 없어 **안내 시트**를 연다 — 「공유(□↑) → 홈 화면에 추가」.
 * 그 밖의 기기(이미 설치한 앱 · 설치할 길이 없는 브라우저)에서는 아무것도 그리지 않는다.
 */
export function InstallAppButton({ className }: { className?: string }) {
    const mode = useInstallMode()
    const [guideOpen, setGuideOpen] = useState(false)

    if (mode === 'prompt') {
        return (
            <ActionButton size="sm" className={className} onClick={() => void promptInstall()}>
                <Download aria-hidden className="size-3.5" />
                앱 설치
            </ActionButton>
        )
    }
    if (mode === 'ios_guide') {
        return (
            <>
                <ActionButton size="sm" className={className} onClick={() => setGuideOpen(true)}>
                    <Share aria-hidden className="size-3.5" />
                    설치 방법 보기
                </ActionButton>
                <InstallGuideSheet open={guideOpen} onOpenChange={setGuideOpen} />
            </>
        )
    }
    return null
}
