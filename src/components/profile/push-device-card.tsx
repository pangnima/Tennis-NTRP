'use client'

import { useEffect, useState, useTransition } from 'react'

import { Switch } from '@/components/ui/switch'
import { disablePushAction, enablePushAction } from '@/lib/actions/push'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import type { PushSupport } from '@/lib/notifications/push'
import { currentSubscription, detectPushSupport, subscribePush, toPushTarget } from '@/lib/notifications/push-browser'
import { cn } from '@/lib/utils'

/** 켤 수 없는 기기의 한 줄 — 스위치 대신 이유와 할 일을 말한다 */
const BLOCKED_TEXT: Record<Exclude<PushSupport, 'ready'>, string> = {
    unsupported: '이 브라우저는 휴대폰 알림을 받지 못합니다. 크롬·엣지·사파리(아이폰은 홈 화면 앱)에서 켤 수 있습니다.',
    ios_install: '아이폰·아이패드는 홈 화면에 추가한 앱에서만 알림을 받습니다. 사파리의 공유 버튼 → 「홈 화면에 추가」로 설치한 뒤, 그 앱의 내 정보에서 켜 주세요.',
    denied: '이 사이트의 알림이 브라우저에서 막혀 있습니다. 브라우저(또는 휴대폰) 설정에서 ntrp.me의 알림을 허용한 뒤 다시 켜 주세요.',
}

/**
 * 내 정보의 「이 기기 알림」(PWA 2단계) — 쪽지·댓글·참가 신청처럼 **내가 볼 일**이 생기면 이 기기로 알린다(11종, `PUSH_TYPES`).
 * 기기마다 따로 켠다. 켜는 순간 브라우저가 권한을 묻는다(누른 버튼에서만 묻는다).
 * `initialOn` = 서버가 본 「이 회원이 이 기기에서 켰다」(쿠키) — 브라우저의 구독이 실제로 있어야 켜짐으로 그린다.
 */
export function PushDeviceCard({ initialOn }: { initialOn: boolean }) {
    const [support, setSupport] = useState<PushSupport | null>(null)
    const [on, setOn] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    useEffect(() => {
        const s = detectPushSupport()
        void (async () => {
            const sub = s === 'ready' ? await currentSubscription().catch(() => null) : null
            setSupport(s)
            setOn(initialOn && sub !== null)
        })()
    }, [initialOn])

    function change(next: boolean) {
        setError(null)
        startTransition(async () => {
            if (!next) {
                const sub = await currentSubscription().catch(() => null)
                const result = await disablePushAction(sub?.endpoint ?? null)
                if (result.error) return setError(result.error)
                setOn(false)
                return notify.success('이 기기로 알림을 받지 않습니다')
            }
            const sub = await subscribePush().catch(() => null)
            if (sub === 'denied') { setSupport(detectPushSupport()); return setError('알림이 허용되지 않았습니다.') }
            const target = sub ? toPushTarget(sub) : null
            if (!target) return setError('이 기기에서 알림을 켜지 못했습니다. 잠시 후 다시 시도해 주세요.')
            const result = await enablePushAction(target)
            if (result.error) return setError(result.error)
            setOn(true)
            notify.success('이 기기로 알림을 받습니다')
        })
    }

    const blocked = support && support !== 'ready' ? BLOCKED_TEXT[support] : null
    return (
        <div id="push" className={cn(CARD_BASE, 'scroll-mt-4 space-y-2 p-5 sm:p-6')}>
            <div className="flex items-center justify-between gap-3">
                <label htmlFor="push-device" className={cn(TYPO.h4, 'cursor-pointer')}>이 기기 알림</label>
                {!blocked && (
                    <Switch id="push-device" checked={on} disabled={support === null || pending} onCheckedChange={(checked) => change(checked === true)} />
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
