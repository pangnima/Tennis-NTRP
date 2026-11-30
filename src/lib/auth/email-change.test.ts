import { describe, it, expect } from 'vitest'
import { validateEmailChange } from './email-change'

describe('validateEmailChange', () => {
    it('정규화된 새 주소', () => {
        expect(validateEmailChange('old@a.com', '  New@B.com ')).toEqual({ ok: true, email: 'new@b.com' })
    })

    it('지금 주소와 같으면(대소문자 무시) 거절', () => {
        expect(validateEmailChange('Same@A.com', 'same@a.com')).toEqual({ ok: false, error: '지금 쓰는 이메일과 같습니다.' })
    })

    it.each(['', '   ', null])('%s → 입력 요청', (raw) => {
        expect(validateEmailChange('old@a.com', raw)).toEqual({ ok: false, error: '새 이메일을 입력해 주세요.' })
    })

    it.each(['abc', 'a@b', 'a b@c.com'])('%s → 형식 오류', (raw) => {
        expect(validateEmailChange('old@a.com', raw)).toEqual({ ok: false, error: '이메일 형식이 올바르지 않습니다.' })
    })
})
