'use client'

import { BellRing } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Notice } from '@/components/common/notice'
import { IOS_INSTALL_STEPS } from '@/lib/notifications/push'
import { VAPID_PUBLIC_KEY, currentSubscription, detectPushSupport } from '@/lib/notifications/push-browser'

const LINK = 'font-medium text-foreground underline underline-offset-2'

/**
 * 알림 목록 위 한 줄(PWA 2단계) — 이 기기에서 휴대폰 알림을 켤 수 있는데 꺼져 있을 때만. 켜는 곳은 내 정보 카드(와 홈 안내 카드)다.
 * 켤 수 없는 기기(지원 안 함 · 막음)에는 그리지 않는다. 아이폰 사파리 탭은 내 정보로 보내도 켤 수 없어 **설치 순서**를 말한다.
 */
export function PushOffNotice({ deviceOn }: { deviceOn: boolean }) {
    const [mode, setMode] = useState<'off' | 'ios_install' | null>(null)

    useEffect(() => {
        if (!VAPID_PUBLIC_KEY) return
        const support = detectPushSupport()
        if (support === 'unsupported' || support === 'denied') return
        void (async () => {
            if (support === 'ios_install') return setMode('ios_install')
            const sub = await currentSubscription().catch(() => null)
            setMode(deviceOn && sub ? null : 'off')
        })()
    }, [deviceOn])

    if (!mode) return null
    return (
        <Notice tone="primary" icon={<BellRing aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />} className="mb-4">
            {mode === 'ios_install' ? (
                <>
                    아이폰은 홈 화면에 추가한 앱에서 휴대폰 알림을 받습니다. {IOS_INSTALL_STEPS}{' '}
                    <Link href="/guide#notifications" className={LINK}>자세히 보기</Link>
                </>
            ) : (
                <>
                    이 기기의 휴대폰 알림이 꺼져 있습니다. 쪽지·댓글·참가 신청을 바로 받으려면{' '}
                    <Link href="/profile/settings#push" className={LINK}>내 정보에서 켜 주세요</Link>.
                </>
            )}
        </Notice>
    )
}
