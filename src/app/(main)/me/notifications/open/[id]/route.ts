import { NextResponse, type NextRequest } from 'next/server'

import { openNotification } from '@/lib/notifications/open-landing'
import { createClient } from '@/lib/supabase/server'

/**
 * 휴대폰 알림(웹 푸시)을 눌렀을 때 여는 주소(PWA 2단계, `notificationOpenPath`) — 읽음으로 바꾸고 목적지로 보낸다(`openNotification`).
 * 비로그인은 로그인으로 보내고(`next` = 이 주소), 로그인 액션이 같은 일을 하고 목적지로 바로 보낸다(`resolveNotificationLanding`).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        const login = new URL('/login', request.url)
        login.searchParams.set('next', request.nextUrl.pathname)
        return NextResponse.redirect(login)
    }
    return NextResponse.redirect(new URL(await openNotification(supabase, user.id, id), request.url))
}
