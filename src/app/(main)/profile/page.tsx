import { redirect } from 'next/navigation'

import { statsHref } from '@/lib/nav-items'
import { createClient } from '@/lib/supabase/server'

/**
 * `/profile` — 내 통계로 보낸다(12-10). 통계 주소에는 회원 id가 들어가 로그인 전의 화면(랜딩의 바로가기)이 가리킬 수 없어서
 * 이 주소를 둔다. 비로그인은 미들웨어가 `/login?next=/profile`로 먼저 보낸다.
 */
export default async function MyStatsRedirect() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    redirect(user ? statsHref(user.id) : '/login?next=/profile')
}
