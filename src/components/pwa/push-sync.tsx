'use client'

import { useEffect } from 'react'

import { syncPushAction } from '@/lib/actions/push'
import { VAPID_PUBLIC_KEY, currentSubscription, toPushTarget } from '@/lib/notifications/push-browser'

const SYNCED_KEY = 'push-synced'

/**
 * 앱을 열 때 한 번(탭마다) — 이 기기에서 **내가 켠** 알림 구독이 아직 살아 있는지 서버와 맞춘다(`syncPushAction`).
 * 브라우저가 권한을 거뒀거나 endpoint를 갈아 끼웠으면 DB를 따라 고친다. 켜지 않은 기기면 레이아웃이 이 조각을 넣지 않는다.
 * 화면에는 아무것도 그리지 않는다.
 */
export function PushSync() {
    useEffect(() => {
        if (!VAPID_PUBLIC_KEY || sessionStorage.getItem(SYNCED_KEY)) return
        sessionStorage.setItem(SYNCED_KEY, '1')
        void (async () => {
            const permission = 'Notification' in window ? Notification.permission : 'denied'
            const sub = permission === 'granted' ? await currentSubscription().catch(() => null) : null
            await syncPushAction(sub ? toPushTarget(sub) : null)
        })()
    }, [])
    return null
}
