/**
 * 운영 실패 알림의 순수 규칙(12-27) — 글자 조립과 보내는 간격. 보내는 손은 `alert.ts`(server-only).
 *
 * **회원을 가리키는 값을 싣지 않는다** — 호출하는 쪽은 코드와 건수만 넘긴다(이름 · 이메일 · id 금지). 그래도 오류 글자가
 * 섞여 들어올 수 있어 `scrubAlertText`가 이메일 · UUID · 주소 · 긴 토큰 모양을 한 번 더 가린다(밖으로 나가는 글자다).
 */

/** 알림을 보내는 자리 — 예약 작업 둘과 푸시 발송 */
export type OpsAlertSource = 'weekly-report' | 'keepalive' | 'push-dispatch'

/** 같은 자리의 알림은 이 간격에 한 통(서버 인스턴스마다 센다 — 같은 실패가 줄줄이 와도 한 통) */
export const OPS_ALERT_INTERVAL_MS = 10 * 60 * 1000
/** 보내기를 기다리는 시간 — 알림이 본래 일을 붙잡지 않게 */
export const OPS_ALERT_TIMEOUT_MS = 3000
/** 본문 길이 상한(Telegram `sendMessage`의 text는 4096자까지 — 훨씬 아래에서 자른다) */
export const OPS_ALERT_MAX_TEXT = 300

/** 지난번에 보낸 뒤 간격이 지났나 — 처음이면 보낸다 */
export function shouldSendAlert(lastSentAt: number | undefined, now: number): boolean {
    return lastSentAt === undefined || now - lastSentAt >= OPS_ALERT_INTERVAL_MS
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
const URL = /\b[a-z][a-z0-9+.-]*:\/\/\S+/gi
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi
/** 열쇠 · 토큰처럼 보이는 긴 덩어리(영문 · 숫자가 섞인 24자 이상) */
const TOKEN = /\b(?=[\w.:-]*\d)(?=[\w.:-]*[A-Za-z])[\w.:-]{24,}\b/g

/** 밖으로 나가는 글자에서 사람 · 기기 · 열쇠를 가리킬 수 있는 모양을 가린다 */
export function scrubAlertText(text: string): string {
    return text.replace(URL, '[주소]').replace(EMAIL, '[이메일]').replace(UUID, '[id]').replace(TOKEN, '[값]')
}

/** 「[ntrp.me · production] weekly-report\n발송 실패 — query_failed」 — 한 줄로 누르고 길이를 자른다 */
export function buildAlertText(source: OpsAlertSource, text: string, env: string | undefined): string {
    const body = scrubAlertText(text).replace(/\s+/g, ' ').trim()
    const clipped = body.length > OPS_ALERT_MAX_TEXT ? `${body.slice(0, OPS_ALERT_MAX_TEXT)}…` : body
    return `[ntrp.me · ${env || 'local'}] ${source}\n${clipped || '(내용 없음)'}`
}
