// Server Component / Server Action / Route Handler 전용.
// Client Component에서는 `client.ts`의 createClient를 사용할 것.
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { cache } from 'react'
import type { Database } from '@/types/supabase'
import { supabaseEnv } from '@/lib/supabase/env'

/**
 * 요청 하나에 클라이언트 하나(12-17) — 레이아웃·페이지·쿼리 도우미가 저마다 부르던 것을 `cache()`가 한 벌로 묶는다.
 * 화면을 그리는 동안(Server Component)만 묶이고, 서버 액션·라우트 핸들러에서는 부를 때마다 새로 만든다(React `cache`의 범위).
 * 같은 클라이언트를 나눠 쓰면 `getClaims()`가 토큰을 갱신했을 때 뒤의 조회도 새 토큰을 쓴다.
 */
export const createClient = cache(async () => {
    const cookieStore = await cookies()
    const { url, anonKey } = supabaseEnv()

    return createServerClient<Database>(
        url,
        anonKey,
        {
            cookies: {
                getAll() {
                    return cookieStore.getAll()
                },
                setAll(cookiesToSet) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            cookieStore.set(name, value, options)
                        )
                    } catch {
                        // Server Component는 read-only이므로 쿠키 set 실패를 무시.
                        // 실제 세션 쿠키 갱신은 middleware.ts의 updateSession에서 처리됨.
                    }
                },
            },
        }
    )
})
