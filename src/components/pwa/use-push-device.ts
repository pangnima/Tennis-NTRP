'use client'

import { useEffect, useState, useTransition } from 'react'

import { disablePushAction, enablePushAction } from '@/lib/actions/push'
import { notify } from '@/lib/feedback/notify'
import type { PushSupport } from '@/lib/notifications/push'
import { markPushJustEnabled } from '@/components/pwa/push-synced'
import { currentSubscription, detectPushSupport, subscribePush, toPushTarget } from '@/lib/notifications/push-browser'

const UNREACHABLE = '연결이 끊겨 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'

export type PushDevice = {
    /** 이 기기에서 켤 수 있는가 — null = 아직 모른다(첫 그림 · 서버 그림) */
    support: PushSupport | null
    /** 화면에 그릴 켜짐 — 누르면 **먼저 바뀌고**, 실패하면 되돌아간다 */
    on: boolean
    /** 처리 중인 방향(「켜는 중...」·「끄는 중...」) — 없으면 null */
    pending: 'on' | 'off' | null
    error: string | null
    change: (next: boolean) => void
}

/**
 * 「이 기기 알림」 켜기·끄기(PWA 2단계) — 내 정보 카드와 홈 안내 카드가 함께 쓴다(켜는 코드는 하나).
 *
 * **누르는 즉시 바뀐다**(12-15): 켜기는 권한 확인 → 워커 준비 → (처음이면) 푸시 서버 등록 → 서버 액션 → 화면 다시 그리기
 * (액션이 기기 쿠키를 바꾸면 Next가 페이지와 셸을 다시 그린다)까지 이어져, 끝날 때까지 기다리면 스위치가 멈춘 것처럼 보였다.
 * 그래서 먼저 바꿔 그리고, 실패·거부면 되돌린 뒤 그 자리에 한 줄을 남긴다(「쪽지 받기」와 같은 방식).
 *
 * `initialOn` = 서버가 본 「이 회원이 이 기기에서 켰다」(쿠키) — 브라우저의 구독이 실제로 있어야 켜짐으로 그린다.
 * 액션이 쿠키를 바꿔 다시 그리면 `initialOn`이 따라 바뀌고, 이 효과가 다시 돌아 같은 값으로 맞춘다.
 */
export function usePushDevice(initialOn: boolean): PushDevice {
    const [support, setSupport] = useState<PushSupport | null>(null)
    const [on, setOn] = useState(false)
    const [direction, setDirection] = useState<'on' | 'off'>('on')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    useEffect(() => {
        const s = detectPushSupport()
        void (async () => {
            const sub = s === 'ready' ? await currentSubscription().catch(() => null) : null
            setSupport(s)
            setOn(initialOn && sub !== null)
        })()
    }, [initialOn])

    /** 켜기 — 실패하면 그 이유 한 줄, 성공하면 null */
    async function turnOn(): Promise<string | null> {
        const sub = await subscribePush().catch(() => null)
        if (sub === 'denied') {
            setSupport(detectPushSupport())
            return '알림이 허용되지 않았습니다.'
        }
        const target = sub ? toPushTarget(sub) : null
        if (!target) return '이 기기에서 알림을 켜지 못했습니다. 잠시 후 다시 시도해 주세요.'
        // 켜기가 곧 동기화다 — 다시 그려진 레이아웃이 붙일 `PushSync`가 같은 요청을 또 보내지 않게 액션보다 먼저 남긴다
        markPushJustEnabled()
        const result = await enablePushAction(target)
        if (result.error) return result.error
        notify.success('이 기기로 알림을 받습니다')
        return null
    }

    async function turnOff(): Promise<string | null> {
        const sub = await currentSubscription().catch(() => null)
        const result = await disablePushAction(sub?.endpoint ?? null)
        if (result.error) return result.error
        notify.success('이 기기로 알림을 받지 않습니다')
        return null
    }

    function change(next: boolean) {
        setError(null)
        setOn(next)
        setDirection(next ? 'on' : 'off')
        startTransition(async () => {
            // 서버 액션이 닿지 못하면(연결 끊김) 호출이 예외를 던진다 — 화면 전체의 오류 경계로 넘기지 않고 이 자리에서 되돌린다
            const failed = await (next ? turnOn() : turnOff()).catch(() => UNREACHABLE)
            if (failed) {
                setOn(!next)
                setError(failed)
            }
        })
    }

    return { support, on, pending: isPending ? direction : null, error, change }
}
