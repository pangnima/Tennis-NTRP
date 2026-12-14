import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

import type { Database } from '@/types/supabase'

import { PUSH_DEVICE_COOKIE, decodePushDevice, encodePushDevice, type PushDevice } from './push'

const ONE_YEAR = 60 * 60 * 24 * 365

/** 이 기기에서 켠 회원·endpoint(쿠키) — 다른 회원이 켠 것이면 null */
export async function readPushDevice(userId: string): Promise<PushDevice | null> {
    const device = decodePushDevice((await cookies()).get(PUSH_DEVICE_COOKIE)?.value)
    return device && device.userId === userId ? device : null
}

export async function writePushDevice(device: PushDevice): Promise<void> {
    (await cookies()).set(PUSH_DEVICE_COOKIE, encodePushDevice(device), {
        httpOnly: true, sameSite: 'lax', path: '/', maxAge: ONE_YEAR, secure: process.env.NODE_ENV === 'production',
    })
}

export async function clearPushDevice(): Promise<void> {
    (await cookies()).delete(PUSH_DEVICE_COOKIE)
}

type Client = SupabaseClient<Database>

/**
 * 로그아웃 — **이 기기의 구독만** 지운다(방침 4조: 로그아웃하면 그 기기의 알림 구독을 지운다). 세션이 살아 있을 때 불러야 한다.
 * 실패해도 로그아웃은 막지 않는다 — 남은 구독은 쿠키가 없어 다른 회원 몫으로 옮겨지지 않고, 그 회원 알림만 그 기기로 간다.
 */
export async function forgetThisPushDevice(supabase: Client, userId: string): Promise<void> {
    const device = await readPushDevice(userId)
    if (device) await supabase.rpc('delete_push_subscription', { p_endpoint: device.endpoint })
    await clearPushDevice()
}

/**
 * 비밀번호 변경·재설정 — 세션을 끊는 기기의 구독도 함께 지운다. `keepThisDevice`면 이 기기는 남긴다(변경 = 다른 기기만 끊는다).
 */
export async function clearOtherPushDevices(supabase: Client, userId: string, keepThisDevice: boolean): Promise<void> {
    const device = keepThisDevice ? await readPushDevice(userId) : null
    await supabase.rpc('clear_my_push_subscriptions', device ? { p_keep_endpoint: device.endpoint } : {})
    if (!keepThisDevice) await clearPushDevice()
}
