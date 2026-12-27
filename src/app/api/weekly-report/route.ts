import { NextResponse } from 'next/server'

import { opsAlert } from '@/lib/ops/alert'
import { resolveWeek } from '@/lib/reports/weekly'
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
 * `?week=YYYY-MM-DD` = 그 날짜가 속한 주(시험 · 놓친 주 다시 보내기). 없거나 틀리면 · 아직 끝나지 않은 주면 지난주.
 * 같은 주를 다시 불러도 알림은 회원마다 한 번이다(`dedupe_key`).
 *
 * **보내지 못하면 운영자에게 알린다**(12-27 `opsAlert` — 열쇠 없음 · 조회 실패 · 예외 · 받는 사람이 상한을 넘음. 코드와 건수만 싣는다).
 */
export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET
    if (secret) {
        if (request.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 })
    } else if (process.env.NODE_ENV === 'production') {
        await opsAlert('weekly-report', '열쇠가 없어 보내지 않았습니다 — cron_secret_missing')
        return NextResponse.json({ ok: false, error: 'cron_secret_missing' }, { status: 503 })
    }

    const param = new URL(request.url).searchParams.get('week')
    // 화면과 같은 규칙 — 끝나지 않은 주(이번 주 · 앞날)는 지난주로 돌린다. 그대로 보내면 덜 찬 숫자가 「지난주」로 나가고,
    // 그 주의 `dedupe_key`가 먼저 박혀 다음 월요일의 정식 발송이 건너뛰어진다(12-24)
    const week = resolveWeek(param)
    const result = await sendWeeklyReports(week).catch((e: unknown) => {
        console.error('[weekly-report] 보내다 멈췄습니다', e instanceof Error ? e.message : e)
        return { ok: false as const, reason: 'threw' as const }
    })
    if (!result.ok) {
        console.error('[weekly-report] 보내지 못했습니다', result.reason)
        await opsAlert('weekly-report', `발송 실패 — ${result.reason}`)
        return NextResponse.json({ ok: false, week, error: result.reason }, { status: 500 })
    }
    if (result.overflow > 0) await opsAlert('weekly-report', `받는 사람이 상한을 넘었습니다 — ${result.overflow}명에게 보내지 못했습니다`)
    return NextResponse.json({ ok: true, week, candidates: result.candidates, sent: result.sent, skipped: result.skipped })
}
