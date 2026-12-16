'use client'

import { Switch } from '@/components/ui/switch'
import { usePushDevice } from '@/components/pwa/use-push-device'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { PUSH_BLOCKED_TEXT } from '@/lib/notifications/push'
import { cn } from '@/lib/utils'

const PENDING_TEXT = { on: '켜는 중...', off: '끄는 중...' } as const

/**
 * 내 정보의 「이 기기 알림」(PWA 2단계) — 쪽지·댓글·참가 신청처럼 **내가 볼 일**이 생기면 이 기기로 알린다(17종, `PUSH_TYPES`).
 * 기기마다 따로 켠다. 켜는 순간 브라우저가 권한을 묻는다(누른 버튼에서만 묻는다). 켜고 끄는 일은 `usePushDevice` 하나 —
 * 홈 안내 카드도 같은 코드로 켠다. 스위치는 누르는 즉시 바뀌고, 끝날 때까지 옆에 「켜는 중...」이 붙는다.
 * 설치는 이 카드의 일이 아니다 — 바로 아래 「앱 설치」 카드(`InstallAppCard`)가 맡는다(알림과 설치를 한 덩어리로 읽지 않게, 12-15).
 */
export function PushDeviceCard({ initialOn }: { initialOn: boolean }) {
    const { support, on, pending, error, change } = usePushDevice(initialOn)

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
        </div>
    )
}
