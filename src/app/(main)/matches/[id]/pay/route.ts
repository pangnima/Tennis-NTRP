import { NextResponse, type NextRequest } from 'next/server'

import { PAY_UNAVAILABLE_NOTICE, validatePayLink } from '@/lib/profile/payout-account'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

/**
 * 송금 링크로 넘기기(0140) — 참가자 표의 [토스로 보내기] · [카카오페이로 보내기]가 새 탭으로 여는 주소다.
 *
 * 받는 사람의 링크를 **화면에 싣지 않고** 누를 때 여기서 확인해 넘긴다(계좌번호와 같은 원칙): 그 매칭의 참가 회원 ∧ 정산 중일 때만
 * DB가 준다(`get_match_pay_link` — 시도 제한도 계좌번호와 함께 센다). 서버 액션 → `window.open`이 아니라 주소인 까닭은
 * 사파리가 기다린 뒤의 새 창을 막아서다 — 일반 링크는 막히지 않는다.
 * 넘기기 직전에 주소를 한 번 더 검사한다(`validatePayLink` — 허용 호스트 둘). 받을 수 없으면 매칭 화면으로 돌려보내 한 줄로 말한다(`?notice=pay-unavailable`).
 * 결제 연동이 아니다 — 보낸 뒤의 [정산 완료]는 받는 사람이 누른다.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    // 넘기지 못하면 까닭을 말한다 — 표식 없이 돌려보내면 새 탭에 매칭 화면만 다시 열려 버튼이 고장으로 보였다(12-24)
    const back = NextResponse.redirect(new URL(`/matches/${encodeURIComponent(id)}?notice=${PAY_UNAVAILABLE_NOTICE}`, request.url))
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return back

    const { data, error } = await supabase.rpc('get_match_pay_link', { p_match_id: id })
    const link = !error && data ? validatePayLink(data) : null
    if (!link || !link.ok || !link.value) return back

    const response = NextResponse.redirect(link.value)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
}
