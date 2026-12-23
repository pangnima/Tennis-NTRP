import { NextResponse } from 'next/server'

import { isValidDate } from '@/lib/analytics/date-utils'
import { previousWeekKst, weekOf } from '@/lib/reports/weekly'
import { sendWeeklyReports } from '@/lib/reports/weekly-send'

export const dynamic = 'force-dynamic'
// 받는 사람마다 전적을 읽는다 — 넉넉히 둔다(Hobby · Fluid 상한 300초)
export const maxDuration = 300

/**
 * 주간 리포트 예약 라우트(0139) — Vercel Cron이 **일요일 23시대 UTC = 월요일 8시대 KST**에 한 번 부른다(`vercel.json` crons.
 * Hobby는 그 시(hour) 안 어디서든 돈다). Cron은 Production 배포에서만 돌므로 자연히 prod만 보낸다.
 *
 * 열쇠는 `Authorization: Bearer <CRON_SECRET>` — Vercel이 Cron 요청에 실어 보낸다. **알림을 만드는 라우트라 열쇠 없는 배포는
 * 닫는다**(503 — `/api/keepalive`는 읽기 한 번이라 열어 두지만 여기는 아니다). 로컬 개발 서버만 열쇠 없이 열린다.
 *
 * `?week=YYYY-MM-DD` = 그 날짜가 속한 주(시험 · 놓친 주 다시 보내기). 없거나 틀리면 지난주.
 * 같은 주를 다시 불러도 알림은 회원마다 한 번이다(`dedupe_key`).
 */
export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET
    if (secret) {
        if (request.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 })
    } else if (process.env.NODE_ENV === 'production') {
        return NextResponse.json({ ok: false, error: 'cron_secret_missing' }, { status: 503 })
    }

    const param = new URL(request.url).searchParams.get('week')
    const week = param && isValidDate(param) ? weekOf(param) : previousWeekKst()
    const result = await sendWeeklyReports(week)
    if (!result.ok) {
        console.error('[weekly-report] 보내지 못했습니다', result.reason)
        return NextResponse.json({ ok: false, week, error: result.reason }, { status: 500 })
    }
    return NextResponse.json({ ok: true, week, candidates: result.candidates, sent: result.sent, skipped: result.skipped })
}
