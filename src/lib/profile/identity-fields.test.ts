import { describe, expect, it } from 'vitest'

import { checkIdentityFields, isNicknameConflict, NICKNAME_UNIQUE_INDEX } from './identity-fields'

describe('checkIdentityFields — 가입과 프로필 설정이 같은 규칙을 본다', () => {
    it('통과하면 정규화한 값을 돌려준다 — 검증한 값과 저장할 값이 같다', () => {
        const result = checkIdentityFields({ name: ' 홍길동 ', nickname: ' 테니스왕 ', phone: '01012345678' })
        expect(result).toEqual({ ok: true, values: { name: '홍길동', nickname: '테니스왕', phone: '010-1234-5678' } })
    })

    it('손대지 않은 휴대폰 칸(「010-」)은 미입력이다 · 적었으면 형식을 본다', () => {
        expect(checkIdentityFields({ nickname: '테니스왕', phone: '010-' })).toMatchObject({ ok: true, values: { phone: '' } })
        expect(checkIdentityFields({ nickname: '테니스왕', phone: null })).toMatchObject({ ok: true, values: { phone: '' } })
        expect(checkIdentityFields({ nickname: '테니스왕', phone: '010-12' }).ok).toBe(false)
    })

    it('이름은 넘어왔을 때만 본다 — 프로필 설정에는 이름 칸이 없다', () => {
        expect(checkIdentityFields({ nickname: '테니스왕', phone: '' }).ok).toBe(true)
        expect(checkIdentityFields({ name: '', nickname: '테니스왕', phone: '' }).ok).toBe(false)
    })

    it('닉네임이 비면 거절한다 · 파일이 온 칸은 빈 글자로 읽는다', () => {
        expect(checkIdentityFields({ nickname: '   ', phone: '' }).ok).toBe(false)
        expect(checkIdentityFields({ nickname: new File([], 'x'), phone: '' }).ok).toBe(false)
    })
})

describe('isNicknameConflict — 동시 제출이 인덱스에서 걸렸나', () => {
    it('23505이면서 닉네임 인덱스일 때만', () => {
        expect(isNicknameConflict({ code: '23505', message: `duplicate key value violates unique constraint "${NICKNAME_UNIQUE_INDEX}"` })).toBe(true)
        expect(isNicknameConflict({ code: '23505', message: 'users_login_id_unique_idx' })).toBe(false)
        expect(isNicknameConflict({ code: '42501', message: NICKNAME_UNIQUE_INDEX })).toBe(false)
        expect(isNicknameConflict(null)).toBe(false)
    })
})
