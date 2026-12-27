import 'server-only'

import { buildAlertText, OPS_ALERT_TIMEOUT_MS, shouldSendAlert, type OpsAlertSource } from './alert-text'

/** 자리마다 마지막으로 보낸 시각 — 서버 인스턴스의 기억(인스턴스가 바뀌면 다시 센다) */
const lastSentAt = new Map<OpsAlertSource, number>()

/**
 * 운영 실패 알림(12-27, 오너 결정 — 「실패 알림만 작게」) — 예약 작업과 푸시 발송이 실패했을 때 운영자의 Telegram으로 한 줄.
 *
 * 환경변수 `OPS_TELEGRAM_BOT_TOKEN` · `OPS_TELEGRAM_CHAT_ID`가 **둘 다 있을 때만** 보낸다 — 없으면 아무 일도 하지 않는다
 * (로컬 · Preview · 값을 넣기 전의 운영). 알림은 덤이다: 3초만 기다리고, 실패해도 던지지 않으며, 본래 일의 결과를 바꾸지 않는다.
 *
 *   · **회원을 가리키는 값을 넘기지 않는다** — `text`에는 코드와 건수만(`alert-text.ts`가 한 번 더 가린다).
 *   · **토큰이 든 주소를 로그 · 오류에 싣지 않는다** — 실패는 상태 코드나 오류 이름만 남긴다(`fetch`의 오류 글자에는 주소가 실릴 수 있다).
 *   · 같은 자리는 10분에 한 통.
 *
 * 보내는 문은 Telegram Bot API `sendMessage`(`https://api.telegram.org/bot<token>/sendMessage` — `chat_id` · `text`).
 */
export async function opsAlert(source: OpsAlertSource, text: string): Promise<void> {
    const token = process.env.OPS_TELEGRAM_BOT_TOKEN
    const chatId = process.env.OPS_TELEGRAM_CHAT_ID
    if (!token || !chatId) return

    const now = Date.now()
    if (!shouldSendAlert(lastSentAt.get(source), now)) return
    lastSentAt.set(source, now)

    try {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: buildAlertText(source, text, process.env.VERCEL_ENV) }),
            signal: AbortSignal.timeout(OPS_ALERT_TIMEOUT_MS),
            cache: 'no-store',
        })
        if (!res.ok) console.error('[ops-alert] 보내지 못했습니다', res.status)
    } catch (e) {
        console.error('[ops-alert] 보내지 못했습니다', e instanceof Error ? e.name : 'unknown')
    }
}
