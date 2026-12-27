import { describe, expect, it } from 'vitest'

import { readRepo } from '@/lib/design/testing/repo-files'
import { buildAlertText, OPS_ALERT_INTERVAL_MS, OPS_ALERT_MAX_TEXT, scrubAlertText, shouldSendAlert } from './alert-text'

describe('shouldSendAlert — 같은 자리는 10분에 한 통', () => {
    const t0 = Date.UTC(2026, 11, 27, 23, 0, 0)

    it('처음이면 보낸다', () => {
        expect(shouldSendAlert(undefined, t0)).toBe(true)
    })

    it('간격 안이면 보내지 않고, 지나면 보낸다', () => {
        expect(shouldSendAlert(t0, t0 + 1)).toBe(false)
        expect(shouldSendAlert(t0, t0 + OPS_ALERT_INTERVAL_MS - 1)).toBe(false)
        expect(shouldSendAlert(t0, t0 + OPS_ALERT_INTERVAL_MS)).toBe(true)
    })
})

describe('scrubAlertText — 사람 · 기기 · 열쇠를 가리킬 수 있는 모양을 가린다', () => {
    it('이메일 · UUID · 주소 · 긴 토큰', () => {
        expect(scrubAlertText('fail for someone@example.com')).toBe('fail for [이메일]')
        expect(scrubAlertText('user 827441d2-d2b9-4576-a3bc-b3d663c40e52 not found')).toBe('user [id] not found')
        expect(scrubAlertText('POST https://fcm.googleapis.com/fcm/send/abc123 410')).toBe('POST [주소] 410')
        expect(scrubAlertText('key 123456789:AAHk3x9QwErTyUiOpAsDfGhJkLzXcVbNm0 rejected')).toBe('key [값] rejected')
    })

    it('코드와 건수는 그대로 둔다', () => {
        expect(scrubAlertText('발송 실패 — query_failed')).toBe('발송 실패 — query_failed')
        expect(scrubAlertText('받는 사람이 상한을 넘었습니다 — 12명을 다음 주로 미뤘습니다')).toBe('받는 사람이 상한을 넘었습니다 — 12명을 다음 주로 미뤘습니다')
        expect(scrubAlertText('DB 핑 실패 — PGRST301')).toBe('DB 핑 실패 — PGRST301')
    })
})

describe('buildAlertText — 머리 한 줄 + 본문 한 줄', () => {
    it('환경과 자리를 머리에 적는다', () => {
        expect(buildAlertText('weekly-report', '발송 실패 — query_failed', 'production')).toBe('[ntrp.me · production] weekly-report\n발송 실패 — query_failed')
        expect(buildAlertText('keepalive', 'DB 핑 실패 — 57014', undefined)).toBe('[ntrp.me · local] keepalive\nDB 핑 실패 — 57014')
    })

    it('줄바꿈을 누르고 길이를 자른다 · 빈 글자도 보낸다', () => {
        const text = buildAlertText('push-dispatch', `a\n\n  b ${'가'.repeat(OPS_ALERT_MAX_TEXT)}`, 'production')
        const body = text.split('\n')[1]
        expect(body.startsWith('a b 가')).toBe(true)
        expect(body.length).toBe(OPS_ALERT_MAX_TEXT + 1)
        expect(body.endsWith('…')).toBe(true)
        expect(buildAlertText('push-dispatch', '  ', 'production')).toBe('[ntrp.me · production] push-dispatch\n(내용 없음)')
    })

    it('본문에 섞인 이메일 · id는 가려져 나간다', () => {
        expect(buildAlertText('push-dispatch', 'x a@b.co 827441d2-d2b9-4576-a3bc-b3d663c40e52', 'production')).toContain('x [이메일] [id]')
    })
})

describe('보내는 손은 열쇠를 흘리지 않는다(`alert.ts`)', () => {
    const src = readRepo('src/lib/ops/alert.ts')
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')

    it('server-only다', () => {
        expect(src.startsWith("import 'server-only'")).toBe(true)
    })

    it('두 환경변수가 없으면 아무 일도 하지 않는다', () => {
        expect(code).toMatch(/if \(!token \|\| !chatId\) return/)
    })

    it('로그에는 상태 코드와 오류 이름만 — 오류 글자(message)와 주소를 싣지 않는다', () => {
        const logs = [...code.matchAll(/console\.\w+\(([^\n]*)\)/g)].map((m) => m[1])
        expect(logs.length).toBe(2)
        for (const args of logs) {
            expect(args).not.toMatch(/\.message|token|chatId|url\b|\be\)|String\(e\)/)
        }
    })

    it('기다리는 시간에 상한을 둔다', () => {
        expect(code).toContain('AbortSignal.timeout(OPS_ALERT_TIMEOUT_MS)')
    })
})
