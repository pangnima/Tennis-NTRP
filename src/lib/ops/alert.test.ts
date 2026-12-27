import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { OPS_ALERT_INTERVAL_MS } from './alert-text'

// `server-only`는 서버 컴포넌트 밖에서 불리면 던진다 — 보내는 손을 가짜 fetch로 시험하려고 비운다
vi.mock('server-only', () => ({}))

/** 시험용 값 — 실제 열쇠가 아니다 */
const TOKEN = 'TESTTOKEN'
const CHAT = 'TESTCHAT'

describe('opsAlert — 보내는 손', () => {
    const fetchMock = vi.fn()
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    beforeEach(() => {
        vi.resetModules()
        vi.useFakeTimers()
        vi.setSystemTime(new Date('2026-12-27T23:00:00Z'))
        fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 })
        errorLog.mockClear()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubEnv('OPS_TELEGRAM_BOT_TOKEN', TOKEN)
        vi.stubEnv('OPS_TELEGRAM_CHAT_ID', CHAT)
        vi.stubEnv('VERCEL_ENV', 'production')
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    const load = async () => (await import('./alert')).opsAlert

    it('환경변수가 하나라도 없으면 아무 일도 하지 않는다', async () => {
        vi.stubEnv('OPS_TELEGRAM_CHAT_ID', '')
        await (await load())('keepalive', 'DB 핑 실패 — 57014')
        vi.stubEnv('OPS_TELEGRAM_CHAT_ID', CHAT)
        vi.stubEnv('OPS_TELEGRAM_BOT_TOKEN', '')
        await (await load())('keepalive', 'DB 핑 실패 — 57014')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('Telegram sendMessage에 chat_id와 글자를 JSON으로 보낸다', async () => {
        await (await load())('weekly-report', '발송 실패 — query_failed')
        expect(fetchMock).toHaveBeenCalledTimes(1)
        const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
        expect(url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`)
        expect(init.method).toBe('POST')
        expect(JSON.parse(String(init.body))).toEqual({ chat_id: CHAT, text: '[ntrp.me · production] weekly-report\n발송 실패 — query_failed' })
        expect(init.signal).toBeInstanceOf(AbortSignal)
    })

    it('같은 자리는 10분에 한 통 — 다른 자리는 따로 센다', async () => {
        const opsAlert = await load()
        await opsAlert('push-dispatch', '발송 실패 — Error')
        await opsAlert('push-dispatch', '발송 실패 — Error')
        await opsAlert('keepalive', 'DB 핑 실패 — 57014')
        expect(fetchMock).toHaveBeenCalledTimes(2)
        vi.setSystemTime(Date.now() + OPS_ALERT_INTERVAL_MS)
        await opsAlert('push-dispatch', '발송 실패 — Error')
        expect(fetchMock).toHaveBeenCalledTimes(3)
    })

    it('보내기가 실패해도 던지지 않고, 로그에 열쇠 · 주소를 남기지 않는다', async () => {
        const opsAlert = await load()
        fetchMock.mockRejectedValueOnce(new TypeError(`fetch failed: https://api.telegram.org/bot${TOKEN}/sendMessage`))
        await expect(opsAlert('keepalive', 'DB 핑 실패 — 57014')).resolves.toBeUndefined()
        fetchMock.mockResolvedValueOnce({ ok: false, status: 401 })
        await expect(opsAlert('weekly-report', '발송 실패 — threw')).resolves.toBeUndefined()
        expect(errorLog).toHaveBeenCalledTimes(2)
        const logged = JSON.stringify(errorLog.mock.calls)
        expect(logged).not.toContain(TOKEN)
        expect(logged).not.toContain(CHAT)
        expect(logged).not.toContain('api.telegram.org')
        expect(logged).toContain('TypeError')
        expect(logged).toContain('401')
    })
})
