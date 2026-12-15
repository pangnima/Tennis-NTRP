'use server'

import type { ActionResult } from '@/lib/actions/result'
import { LOGIN_REQUIRED } from '@/lib/actions/call-rpc'
import { clearPushDevice, readPushDevice, writePushDevice } from '@/lib/notifications/push-device'
import type { PushTarget } from '@/lib/notifications/push'
import { createClient } from '@/lib/supabase/server'

/**
 * 「이 기기 알림」(PWA 2단계, 0129). 브라우저가 만든 구독(endpoint + 키)을 저장·삭제한다.
 * 저장하면 쿠키에 「이 회원이 이 기기에서 켰다」를 남긴다(`push-device.ts`) — 동기화·로그아웃이 그 쿠키를 읽는다.
 */
const SAVE_FAILED = '알림을 켜지 못했습니다. 잠시 후 다시 시도해 주세요.'

export async function enablePushAction(target: PushTarget): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const { error } = await supabase.rpc('save_push_subscription', { p_endpoint: target.endpoint, p_p256dh: target.p256dh, p_auth: target.auth })
    if (error) return { error: error.message.includes('rate_limited') ? '잠시 후 다시 시도해 주세요.' : SAVE_FAILED }
    await writePushDevice({ userId: user.id, endpoint: target.endpoint })
    return { error: null }
}

export async function disablePushAction(endpoint: string | null): Promise<ActionResult> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: LOGIN_REQUIRED }

    const device = await readPushDevice(user.id)
    const target = endpoint ?? device?.endpoint
    if (target) {
        const { error } = await supabase.rpc('delete_push_subscription', { p_endpoint: target })
        if (error) return { error: '알림을 끄지 못했습니다. 잠시 후 다시 시도해 주세요.' }
    }
    await clearPushDevice()
    return { error: null }
}

/**
 * 앱을 열 때 한 번 — 이 기기에서 **내가 켠** 구독이 그대로인지 맞춘다. 켠 적이 없으면(쿠키 없음·다른 회원) 아무것도 하지 않는다.
 * - 브라우저의 구독이 사라졌다(권한을 거뒀다) → DB에서도 지운다
 * - endpoint가 바뀌었다(브라우저가 갈아 끼웠다·키를 바꿨다) → 옛것을 지우고 새것을 저장
 * - 같다 → **다시 저장한다**(upsert) — 비밀번호 변경·재설정·탈퇴 정리처럼 서버가 구독 행을 지운 뒤 다시 로그인하면 쿠키·브라우저는
 *   「켜짐」인데 DB에 행이 없어 알림이 오지 않았다(12-15 E2E). 탭마다·회원마다 한 번이라(`PushSync`) 시도 제한(시간당 20)에 닿지 않는다.
 *   쿠키의 회원 = 지금 회원일 때만 여기 온다(`readPushDevice`) — 다른 회원에게 저절로 옮기지 않는 규칙은 그대로다
 */
export async function syncPushAction(target: PushTarget | null): Promise<{ on: boolean }> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { on: false }
    const device = await readPushDevice(user.id)
    if (!device) return { on: false }

    if (!target) {
        await supabase.rpc('delete_push_subscription', { p_endpoint: device.endpoint })
        await clearPushDevice()
        return { on: false }
    }
    const { error } = await supabase.rpc('save_push_subscription', { p_endpoint: target.endpoint, p_p256dh: target.p256dh, p_auth: target.auth })
    if (error || target.endpoint === device.endpoint) return { on: true }
    await supabase.rpc('delete_push_subscription', { p_endpoint: device.endpoint })
    await writePushDevice({ userId: user.id, endpoint: target.endpoint })
    return { on: true }
}
