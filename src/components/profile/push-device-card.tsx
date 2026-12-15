'use client'

import { Switch } from '@/components/ui/switch'
import { InstallAppButton, useCanInstall } from '@/components/pwa/install-app-button'
import { usePushDevice } from '@/components/pwa/use-push-device'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { PUSH_BLOCKED_TEXT } from '@/lib/notifications/push'
import { cn } from '@/lib/utils'

const PENDING_TEXT = { on: '켜는 중...', off: '끄는 중...' } as const

/**
 * 내 정보의 「이 기기 알림」(PWA 2단계) — 쪽지·댓글·참가 신청처럼 **내가 볼 일**이 생기면 이 기기로 알린다(11종, `PUSH_TYPES`).
 * 기기마다 따로 켠다. 켜는 순간 브라우저가 권한을 묻는다(누른 버튼에서만 묻는다). 켜고 끄는 일은 `usePushDevice` 하나 —
 * 홈 안내 카드도 같은 코드로 켠다. 스위치는 누르는 즉시 바뀌고, 끝날 때까지 옆에 「켜는 중...」이 붙는다.
 * 설치할 수 있는 기기(안드로이드·PC 크롬)면 아래에 [앱 설치] 한 줄 — 설치하지 않아도 알림은 받는다(아이폰만 설치가 필요하다).
 */
export function PushDeviceCard({ initialOn }: { initialOn: boolean }) {
    const { support, on, pending, error, change } = usePushDevice(initialOn)
    const canInstall = useCanInstall()

    const blocked = support && support !== 'ready' ? PUSH_BLOCKED_TEXT[support] : null
    return (
        <div id="push" className={cn(CARD_BASE, 'scroll-mt-4 space-y-2 p-5 sm:p-6')}>
            <div className="flex items-center justify-between gap-3">
                <label htmlFor="push-device" className={cn(TYPO.h4, 'cursor-pointer')}>이 기기 알림</label>
                {!blocked && (
                    <div className="flex items-center gap-2">
                        <span aria-live="polite" className={TYPO.caption}>{pending ? PENDING_TEXT[pending] : ''}</span>
                        <Switch
                            id="push-device" checked={on} disabled={support === null || pending !== null} aria-busy={pending !== null}
                            onCheckedChange={(checked) => change(checked === true)}
                        />
                    </div>
                )}
            </div>
            <p className={cn(TYPO.caption, 'break-keep')}>
                새 쪽지 · 댓글 · 참가 신청처럼 내가 볼 일이 생기면 이 기기로 알려 줍니다. 기기마다 따로 켜고, 로그아웃하면 꺼집니다.
            </p>
            {blocked && <p className={cn(TYPO.body2, 'break-keep')}>{blocked}</p>}
            {error && <p role="alert" className={cn(TYPO.body2, 'text-destructive')}>{error}</p>}
            {canInstall && (
                <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                    <p className={cn(TYPO.caption, 'break-keep')}>앱으로 설치하면 홈 화면에서 바로 열립니다. 설치하지 않아도 알림은 받습니다.</p>
                    <InstallAppButton />
                </div>
            )}
        </div>
    )
}
