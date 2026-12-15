'use client'

import { BellRing } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { InstallAppButton } from '@/components/pwa/install-app-button'
import { usePushDevice } from '@/components/pwa/use-push-device'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { IOS_INSTALL_STEPS, PUSH_BLOCKED_TEXT, homePushCardMode } from '@/lib/notifications/push'
import { cn } from '@/lib/utils'

/** 닫은 기기 — 그 기기에서는 다시 보이지 않는다(회원과 상관없이 기기 하나에 하나) */
const DISMISSED_KEY = 'home-push-card-dismissed'

// 기기에서만 아는 값(닫았는지 · 손가락 기기인지) — 서버 그림과 첫 그림은 null이라 카드가 없다. 스냅샷은 원시값만
const dismissListeners = new Set<() => void>()
const subscribeDismissed = (listener: () => void) => {
    dismissListeners.add(listener)
    return () => { dismissListeners.delete(listener) }
}
const readDismissed = () => localStorage.getItem(DISMISSED_KEY) !== null
const subscribeNothing = () => () => {}
const readTouch = () => window.matchMedia('(pointer: coarse)').matches
const onServer = () => null

/**
 * 홈 안내 카드(12-15 오너 결정) — **휴대폰에서, 이 기기 알림이 꺼져 있을 때만** 진입 카드 아래에 선다(판정은 `homePushCardMode`).
 * - 켤 수 있는 기기: [알림 켜기]가 그 자리에서 바로 켠다(내 정보 카드와 같은 `usePushDevice`) + 설치할 수 있으면 [앱 설치].
 *   켜고 나면 화면이 다시 그려져(기기 쿠키) 카드가 사라진다.
 * - 아이폰 사파리 탭: 설치해야 받으므로 설치 순서와 가이드 링크.
 * 버튼 줄 끝의 [닫기]로 치우면 그 기기에서는 다시 그리지 않는다 — 켜는 곳은 내 정보 카드에 그대로 있다.
 */
export function HomePushCard({ deviceOn }: { deviceOn: boolean }) {
    const { support, on, pending, error, change } = usePushDevice(deviceOn)
    const dismissed = useSyncExternalStore(subscribeDismissed, readDismissed, onServer)
    const touch = useSyncExternalStore(subscribeNothing, readTouch, onServer)

    function dismiss() {
        localStorage.setItem(DISMISSED_KEY, '1')
        for (const listener of dismissListeners) listener()
    }

    // 누르는 동안(켜는 중)에는 카드를 남긴다 — 「켜는 중...」을 보여 주고, 끝나면 사라진다
    const known = dismissed !== null && touch !== null
    const mode = known ? homePushCardMode({ support, enabledHere: on && pending === null, dismissed, touch }) : 'hidden'
    // 방금 이 카드에서 거부했으면(브라우저가 막음으로 바뀌어 판정은 숨김) 이유를 한 번 말하고 남는다
    const failedHere = error !== null && dismissed === false
    if (mode === 'hidden' && !failedHere) return null

    const ios = mode === 'ios_install'
    return (
        <section aria-labelledby="home-push-title" className={cn(CARD_BASE, 'border-primary/40 p-4')}>
            <div className="flex items-start gap-3">
                <BellRing aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1 space-y-1">
                    <h2 id="home-push-title" className={TYPO.h4}>{ios ? '아이폰은 앱으로 설치하면 알림을 받습니다' : '휴대폰 알림 받기'}</h2>
                    <p className={cn(TYPO.body2Muted, 'break-keep')}>
                        {ios ? IOS_INSTALL_STEPS : '새 쪽지 · 댓글 · 참가 신청처럼 내가 볼 일이 생기면 이 휴대폰으로 바로 알려 드립니다.'}
                    </p>
                </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 pl-8">
                {ios ? (
                    <ActionButton size="sm" href="/guide#notifications">자세히 보기</ActionButton>
                ) : support === 'ready' && (
                    <ActionButton size="sm" variant="solid" disabled={pending !== null} aria-busy={pending !== null} onClick={() => change(true)}>
                        {pending ? '켜는 중...' : '알림 켜기'}
                    </ActionButton>
                )}
                {!ios && <InstallAppButton />}
                {/* 행동은 글자로(디자인 시스템 §4) — 주 행동 왼쪽 · 치우기 오른쪽 */}
                <ActionButton size="sm" variant="ghost" className="ml-auto" onClick={dismiss}>닫기</ActionButton>
            </div>
            {failedHere && (
                <p role="alert" className={cn(TYPO.body2, 'mt-2 pl-8 text-destructive break-keep')}>
                    {support === 'denied' ? PUSH_BLOCKED_TEXT.denied : error}
                </p>
            )}
        </section>
    )
}
