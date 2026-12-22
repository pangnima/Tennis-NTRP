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
 *
 * **앱을 연 직후가 아니라 조금 뒤에 보낸다**(12-23 — `SYNC_DELAY_MS`). 이 요청은 서버 액션(POST)이라 프록시 · 함수 · Auth 서버를
 * 따로 한 번씩 다녀오는데, 쉬었다 연 앱에서는 그 왕복이 첫 화면을 그리는 요청과 같은 순간에 식은 서버를 함께 두드렸다.
 * 구독 맞추기는 몇 초 늦어도 달라지는 것이 없다. 표시(`claimPushSync`)는 **보낼 때** 남긴다 — 그 전에 화면을 떠나면 다음에 다시 맞춘다.
 */
const SYNC_DELAY_MS = 5_000

export function PushSync({ userId }: { userId: string }) {
    useEffect(() => {
        if (!VAPID_PUBLIC_KEY) return
        const timer = window.setTimeout(() => {
            if (!claimPushSync(userId)) return
            void (async () => {
                const permission = 'Notification' in window ? Notification.permission : 'denied'
                const sub = permission === 'granted' ? await currentSubscription().catch(() => null) : null
                await syncPushAction(sub ? toPushTarget(sub) : null)
            })()
        }, SYNC_DELAY_MS)
        return () => window.clearTimeout(timer)
    }, [userId])
    return null
}
