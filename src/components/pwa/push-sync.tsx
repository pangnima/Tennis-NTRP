'use client'

import { useEffect } from 'react'

import { claimPushSync } from '@/components/pwa/push-synced'
import { syncPushAction } from '@/lib/actions/push'
import { VAPID_PUBLIC_KEY, currentSubscription, toPushTarget } from '@/lib/notifications/push-browser'

/**
 * 앱을 열 때 한 번(탭마다 · **회원마다**) — 이 기기에서 **내가 켠** 알림 구독이 아직 살아 있는지 서버와 맞춘다(`syncPushAction`).
 * 브라우저가 권한을 거뒀거나 endpoint를 갈아 끼웠으면 DB를 따라 고치고, 같으면 다시 저장해 서버가 지운 행을 되살린다.
 * 켜지 않은 기기면 레이아웃이 이 조각을 넣지 않는다.
 * 이 탭에서 방금 켰으면 켜기가 이미 맞췄다(`usePushDevice`가 표시를 남긴다) — 다시 보내지 않는다(`push-synced.ts`).
 * 화면에는 아무것도 그리지 않는다.
 */
export function PushSync({ userId }: { userId: string }) {
    useEffect(() => {
        if (!VAPID_PUBLIC_KEY || !claimPushSync(userId)) return
        void (async () => {
            const permission = 'Notification' in window ? Notification.permission : 'denied'
            const sub = permission === 'granted' ? await currentSubscription().catch(() => null) : null
            await syncPushAction(sub ? toPushTarget(sub) : null)
        })()
    }, [userId])
    return null
}
