'use client'

import { useEffect } from 'react'

import { clearPushSyncedFlags } from '@/components/pwa/push-synced'

/**
 * 로그인 화면 틀(`AuthShell`)이 열리면 이 탭의 「알림 구독 맞춤」 표시를 모두 지운다 — 다음 로그인에서 `PushSync`가 다시 맞춰
 * 서버가 지운 구독(비밀번호 변경·재설정)을 되살린다(12-15). 화면에는 아무것도 그리지 않는다.
 */
export function PushSyncedReset() {
    useEffect(() => {
        clearPushSyncedFlags()
    }, [])
    return null
}
