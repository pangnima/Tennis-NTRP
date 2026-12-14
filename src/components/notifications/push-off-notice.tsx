'use client'

import { BellRing } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Notice } from '@/components/common/notice'
import { VAPID_PUBLIC_KEY, currentSubscription, detectPushSupport } from '@/lib/notifications/push-browser'

/**
 * 알림 목록 위 한 줄(PWA 2단계) — 이 기기에서 휴대폰 알림을 켤 수 있는데 꺼져 있을 때만. 켜는 곳은 내 정보 하나다.
 * 켤 수 없는 기기(지원 안 함 · 막음)에는 그리지 않는다 — 아이폰 사파리 탭은 설치 안내가 필요해 그린다.
 */
export function PushOffNotice({ deviceOn }: { deviceOn: boolean }) {
    const [show, setShow] = useState(false)

    useEffect(() => {
        if (!VAPID_PUBLIC_KEY) return
        const support = detectPushSupport()
        if (support === 'unsupported' || support === 'denied') return
        void (async () => {
            const sub = support === 'ready' ? await currentSubscription().catch(() => null) : null
            setShow(!(deviceOn && sub))
        })()
    }, [deviceOn])

    if (!show) return null
    return (
        <Notice tone="primary" icon={<BellRing aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />} className="mb-4">
            이 기기의 휴대폰 알림이 꺼져 있습니다. 쪽지·댓글·참가 신청을 바로 받으려면{' '}
            <Link href="/profile/settings#push" className="font-medium text-foreground underline underline-offset-2">내 정보에서 켜 주세요</Link>.
        </Notice>
    )
}
