import { createHash, timingSafeEqual } from 'node:crypto'

import { after, NextResponse } from 'next/server'

import { parsePushDispatchBody } from '@/lib/notifications/push'
import { opsAlert } from '@/lib/ops/alert'
import { dispatchPush } from '@/lib/notifications/push-send'

export const dynamic = 'force-dynamic'
// 응답은 바로 하고 보내기는 `after`에서 — DB의 pg_net이 5초만 기다린다(0129). 보내기는 이 시간 안에서 돈다
export const maxDuration = 30

/**
 * 웹 푸시 발송 라우트(PWA 2단계, 0129) — 부르는 쪽은 DB 트리거 `notifications_push_dispatch`(`pg_net`) 하나다.
 *
 * 열쇠는 `x-push-secret` 헤더 = 환경변수 `PUSH_DISPATCH_SECRET` = 그 DB의 Vault `push_dispatch_secret`(같은 값).
 * 비밀값이 없는 배포는 언제나 401이다. 본문은 `{ ids: [알림 id…] }`뿐이고, 무엇을 누구에게 보낼지는
 * 이 id로 DB를 다시 읽어 정한다(`get_push_jobs` — 안 읽음 ∧ 푸시 대상 ∧ 구독 있음) — id를 알아도 남의 알림을 꾸며 보낼 수 없다.
 *
 * 로그인 세션이 없는 서버 간 호출이라 미들웨어의 보호 라우트가 아니다(POST는 통과).
 *
 * **보내지 못하면 운영자에게 알린다**(12-27 `opsAlert`) — 키가 없다 · 예외 · 한 통도 못 보냈다(만료가 아닌 실패뿐). 기기 하나의 만료(410)는
 * 지우면 되는 정상 흐름이라 알리지 않는다. 받는 사람 · 기기를 가리키는 값은 싣지 않는다(건수와 오류 이름만).
 */
export async function POST(request: Request) {
    if (!secretMatches(request.headers.get('x-push-secret'))) {
        return NextResponse.json({ ok: false }, { status: 401 })
    }

    const ids = parsePushDispatchBody(await request.json().catch(() => null))
    if (ids.length === 0) return NextResponse.json({ ok: true, queued: 0 })

    after(async () => {
        try {
            const result = await dispatchPush(ids)
            if (result.status === 'not_configured') {
                console.error('[push] VAPID 키 또는 service_role 키가 없어 보내지 않았습니다.')
                await opsAlert('push-dispatch', '키가 없어 보내지 않았습니다 — not_configured')
            } else if (result.sent === 0 && result.errors > 0) {
                await opsAlert('push-dispatch', `한 통도 보내지 못했습니다 — 실패 ${result.errors}건`)
            }
        } catch (e) {
            console.error('[push] 발송 실패', e instanceof Error ? e.message : e)
            await opsAlert('push-dispatch', `발송 실패 — ${e instanceof Error ? e.name : 'unknown'}`)
        }
    })
    return NextResponse.json({ ok: true, queued: ids.length }, { status: 202 })
}

/** 길이가 달라도 시간이 같게 — 해시끼리 비교한다 */
function secretMatches(given: string | null): boolean {
    const secret = process.env.PUSH_DISPATCH_SECRET
    if (!secret || !given) return false
    const a = createHash('sha256').update(given).digest()
    const b = createHash('sha256').update(secret).digest()
    return timingSafeEqual(a, b)
}
