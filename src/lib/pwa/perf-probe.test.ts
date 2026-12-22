import { describe, expect, it } from 'vitest'

import { formatMs, perfLines, perfReport, perfSwitch, RELOAD_AFTER_HIDDEN_MS, shortPath, type PerfLoad } from './perf-probe'

const load = (over: Partial<PerfLoad> = {}): PerfLoad => ({
    type: 'navigate', discarded: false, goneAfterHiddenMs: null, redirects: 0, ttfbMs: 180, fcpMs: 420, hydratedMs: 900, splash: 'shown', ...over,
})

describe('속도 진단 켜고 끄기', () => {
    it('주소의 ?perf=1이 켜고 표시를 남긴다 — 다음 방문에도 켜져 있게', () => {
        expect(perfSwitch('?perf=1', null)).toEqual({ enabled: true, write: 'set' })
    })

    it('주소의 ?perf=0이 끄고 표시를 지운다', () => {
        expect(perfSwitch('?perf=0', '1')).toEqual({ enabled: false, write: 'clear' })
    })

    it('주소에 없으면 저장된 표시를 따른다 — 보통 사용자에게는 꺼져 있다', () => {
        expect(perfSwitch('', '1')).toEqual({ enabled: true, write: 'none' })
        expect(perfSwitch('?tab=mine', null)).toEqual({ enabled: false, write: 'none' })
        expect(perfSwitch('?perf=yes', null)).toEqual({ enabled: false, write: 'none' })
    })
})

describe('속도 진단의 글자', () => {
    it('시간은 읽기 쉬운 단위로 — 1초 미만 ms · 1분 미만 초 · 그 위는 분·초', () => {
        expect(formatMs(null)).toBe('—')
        expect(formatMs(84.4)).toBe('84ms')
        expect(formatMs(1_863)).toBe('1.86초')
        expect(formatMs(723_000)).toBe('12분 3초')
    })

    it('주소의 긴 식별자는 싣지 않는다(회원 id · 초대 토큰)', () => {
        expect(shortPath('/profile/3f0c2f5e-1b7a-4d55-9a57-0c1d2e3f4a5b')).toBe('/profile/:id')
        expect(shortPath('/invite/AbCdEfGhIjKlMnOpQrStUvWxYz012345/extra')).toBe('/invite/:id/extra')
        expect(shortPath('/matches')).toBe('/matches')
        expect(shortPath('/profile/settings')).toBe('/profile/settings')
    })

    it('버려진 탭을 다시 받은 문서는 그렇다고 말한다', () => {
        const lines = perfLines(load({ discarded: true, goneAfterHiddenMs: 723_000 }), [], [])
        expect(lines[0]).toEqual({ label: '문서', value: '새로 열기 · 버려진 탭을 다시 받음' })
        expect(lines[1]).toEqual({ label: '꺼졌다 켜짐', value: '12분 3초 숨은 뒤 문서를 다시 받음' })
    })

    it('보통의 이동·새로고침은 「꺼졌다 켜짐」이 아니다 — 숨은 시간이 기준에 못 미친다', () => {
        const labels = perfLines(load({ type: 'reload', goneAfterHiddenMs: RELOAD_AFTER_HIDDEN_MS - 1 }), [], []).map((l) => l.label)
        expect(labels).not.toContain('꺼졌다 켜짐')
        expect(labels).not.toContain('리다이렉트')
    })

    it('이동과 복귀를 줄마다 적고, 복사 글자는 한 줄에 하나다', () => {
        const lines = perfLines(
            load({ redirects: 1, splash: 'off' }),
            [{ path: '/matches', commitMs: 120, settledMs: 840 }],
            [{ hiddenMs: 41_000, frameMs: 32 }],
        )
        expect(perfReport(lines)).toBe([
            '문서: 새로 열기',
            '리다이렉트: 1번',
            '첫 바이트: 180ms',
            '첫 그림: 420ms',
            '스크립트 준비: 900ms',
            '스플래시: 없음',
            '이동 /matches: 틀 120ms · 내용 840ms',
            '복귀: 41.00초 숨음 · 첫 프레임 32ms',
        ].join('\n'))
    })
})
