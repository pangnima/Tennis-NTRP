import 'server-only'

import { isRecentRecovery } from '@/lib/auth/recovery-session'
import { createClient } from '@/lib/supabase/server'

export type RecoveryState = 'none' | 'normal' | 'recovery'

/**
 * 지금 세션이 재설정 링크로 만든 것인가 — `/reset-password` 화면과 `resetPasswordAction`이 같은 판정을 쓴다.
 * `getClaims()`는 서명을 검증한 JWT의 claim을 돌려준다(쿠키를 그대로 믿는 `getSession()`을 쓰지 않는다).
 * none = 세션 없음 · normal = 평소 로그인(비밀번호·소셜) · recovery = 최근에 메일 링크를 검증한 세션.
 */
export async function recoveryState(supabase: Awaited<ReturnType<typeof createClient>>): Promise<RecoveryState> {
    const { data } = await supabase.auth.getClaims()
    if (!data?.claims) return 'none'
    return isRecentRecovery(data.claims.amr, Math.floor(Date.now() / 1000)) ? 'recovery' : 'normal'
}
