import { describe, it, expect } from 'vitest'
import { CONFIRM_DESTINATION, isRecentRecovery, parseConfirmType, RECOVERY_MAX_AGE_SEC } from './recovery-session'

const NOW = 1_800_000_000

describe('isRecentRecovery', () => {
    it.each<[string, unknown]>([
        ['amr 없음', undefined],
        ['빈 배열', []],
        ['비밀번호 로그인만', [{ method: 'password', timestamp: NOW - 10 }]],
        ['구글 로그인', [{ method: 'oauth', timestamp: NOW - 10 }]],
        ['문자열형 amr', ['recovery']],
        ['timestamp가 숫자가 아님', [{ method: 'recovery', timestamp: '1800000000' }]],
        ['너무 오래된 재설정', [{ method: 'otp', timestamp: NOW - RECOVERY_MAX_AGE_SEC - 1 }]],
        ['한참 미래의 시각', [{ method: 'recovery', timestamp: NOW + 3600 }]],
    ])('%s → false', (_why, amr) => {
        expect(isRecentRecovery(amr, NOW)).toBe(false)
    })

    it('방금 재설정 링크로 들어온 세션 — token_hash 검증은 otp로 기록된다(dev 실측)', () => {
        expect(isRecentRecovery([{ method: 'otp', timestamp: NOW - 60 }], NOW)).toBe(true)
    })

    it('PKCE 흐름의 recovery도 받는다', () => {
        expect(isRecentRecovery([{ method: 'recovery', timestamp: NOW - 60 }], NOW)).toBe(true)
    })

    it('여러 기록 중 하나가 최근 재설정이면 참', () => {
        expect(isRecentRecovery([{ method: 'password', timestamp: NOW - 9000 }, { method: 'otp', timestamp: NOW - 5 }], NOW)).toBe(true)
    })

    it('시계 차이(60초 안)는 허용', () => {
        expect(isRecentRecovery([{ method: 'recovery', timestamp: NOW + 30 }], NOW)).toBe(true)
    })
})

describe('parseConfirmType', () => {
    it('우리가 보내는 메일 둘만 통과 — 재설정 · 이메일 변경 확인', () => {
        expect(parseConfirmType('recovery')).toBe('recovery')
        expect(parseConfirmType('email_change')).toBe('email_change')
    })

    it('종류마다 보낼 곳이 하나', () => {
        expect(CONFIRM_DESTINATION).toEqual({ recovery: '/reset-password', email_change: '/profile/settings' })
    })

    it.each(['signup', 'email', 'magiclink', 'invite', '', null, undefined])('%s → null', (raw) => {
        expect(parseConfirmType(raw)).toBeNull()
    })
})
