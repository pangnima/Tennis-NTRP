'use client'

import { useState, useTransition } from 'react'

import { Switch } from '@/components/ui/switch'
import { setPushGroupMutedAction } from '@/lib/actions/notifications'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { type PushGroupKey, pushGroupNotice, visiblePushGroups, withGroupMuted } from '@/lib/notifications/prefs'
import { cn } from '@/lib/utils'

/**
 * 내 정보의 「받을 알림」(0162) — 휴대폰 알림을 묶음마다 끄고 켠다. 스위치마다 바꾸면 바로 저장한다
 * (화면이 그대로인 성공이라 토스트로 알리고, 실패하면 그 스위치만 되돌린다).
 * 「이 기기 알림」이 **기기**의 스위치라면 이것은 **계정**의 설정이다 — 모든 기기에 적용된다.
 * 끌 수 있는 것은 여섯 묶음뿐이다(`lib/notifications/prefs.ts`) — 매칭 진행 알림에는 스위치가 없다.
 */
export function NotificationPrefsCard({ initialMuted, clubsOpen }: { initialMuted: PushGroupKey[]; clubsOpen: boolean }) {
    const [muted, setMuted] = useState(initialMuted)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    function change(key: PushGroupKey, receive: boolean) {
        // 함수형 갱신 — 연달아 누른 두 스위치가 서로를 덮지 않는다
        setMuted((prev) => withGroupMuted(prev, key, !receive))
        setError(null)
        startTransition(async () => {
            const result = await reachable(() => setPushGroupMutedAction(key, !receive))
            if (result.error) {
                setMuted((prev) => withGroupMuted(prev, key, receive))
                return setError(result.error)
            }
            notify.success(pushGroupNotice(key, !receive))
        })
    }

    return (
        <div id="push-prefs" className={cn(CARD_BASE, 'scroll-mt-4 p-5 sm:p-6')}>
            <h2 className={TYPO.h4}>받을 알림</h2>
            <p className={cn(TYPO.caption, 'mt-2 break-keep')}>
                휴대폰 알림으로 받을 소식을 고릅니다. 모든 기기에 적용됩니다. 끄더라도 알림 목록에는 남습니다.
            </p>
            <ul className="mt-2 divide-y divide-border">
                {visiblePushGroups(clubsOpen).map((group) => (
                    <li key={group.key} className="flex items-center justify-between gap-3 py-3">
                        <label htmlFor={`push-group-${group.key}`} className="min-w-0 cursor-pointer">
                            <span className={cn(TYPO.body2Strong, 'block')}>{group.label}</span>
                            <span className={cn(TYPO.caption, 'mt-0.5 block break-keep')}>{group.hint}</span>
                        </label>
                        <Switch
                            id={`push-group-${group.key}`} checked={!muted.includes(group.key)} disabled={pending}
                            onCheckedChange={(checked) => change(group.key, checked === true)}
                        />
                    </li>
                ))}
            </ul>
            <p className={cn(TYPO.caption, 'mt-2 break-keep')}>
                참가 신청 · 매칭 변경 · 내일 매칭 · 경기 종료 · 정산처럼 매칭이 진행되는 알림은 끌 수 없습니다.
            </p>
            {error && <p role="alert" className={cn(TYPO.body2, 'mt-2 text-destructive')}>{error}</p>}
        </div>
    )
}
