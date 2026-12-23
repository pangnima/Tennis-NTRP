import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { supabaseEnv } from '@/lib/supabase/env'
import type { Database } from '@/types/supabase'

/**
 * service_role 클라이언트 — RLS를 우회한다. 쓰는 곳은 **넷뿐**이다:
 *   ① 서버 액션 안에서 방금 성공한 쓰기의 뒷정리(게임 참가 회원 전원의 레이팅 캐시 재계산, `lib/games/recompute.ts`)
 *   ② 로그인 전 조회(`lib/auth/server-lookup.ts`, 0113) — service_role 전용 RPC(`resolve_login_email`·`find_login_id`·
 *      `throttle_hit`)만 `.rpc()`로 부른다. 아이디로 이메일을 찾는 일을 anon에게 열지 않기 위해서다.
 *   ③ 웹 푸시 발송(`lib/notifications/push-send.ts`, 0129) — 비밀 헤더로 열린 발송 라우트가 service_role 전용 RPC
 *      `get_push_jobs`·`prune_push_subscriptions`만 `.rpc()`로 부른다(로그인 세션이 없는 DB → 앱 호출이다).
 *   ④ 주간 리포트 발송(`lib/reports/weekly-send.ts`, 0139) — 예약 라우트(`/api/weekly-report`, 비밀 헤더)가 지난주에 친
 *      구독 회원의 게임을 읽고 `send_notifications`로 알림을 넣는다(로그인 세션이 없는 예약 작업이다. 대상은 주소가 아니라 날짜로만 고른다).
 * 그 밖에, 사용자 입력으로 대상을 고르는 테이블 조회·쓰기(`.from()`)에 쓰지 않는다.
 *
 * 키(`SUPABASE_SERVICE_ROLE_KEY`)가 없으면 null — ①은 아무것도 하지 않고(레이팅 캐시는 회원 세션으로 쓸 수 없다, 0103)
 * ②는 로그인을 처리하지 못한다(화면에 한 줄 + 서버 로그).
 * 로컬 `.env.local`은 dev 키, prod 키는 Vercel Production env에만 둔다. `NEXT_PUBLIC_`을 붙이지 않는다.
 */
export function createAdminClient(): SupabaseClient<Database> | null {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!key) return null
    return createClient<Database>(supabaseEnv().url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
