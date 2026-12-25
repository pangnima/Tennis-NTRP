import { describe, expect, it } from 'vitest'
import {
    authProviders, enabledSocialProviders, kakaoUserIdOf, hasPasswordIdentity, isEnabledSocialProvider, isSocialOnPasswordAccount, providesRealName,
    SOCIAL_PROVIDERS, socialAuthQueryParams, socialProviderLabel,
} from './account-providers'

describe('isSocialOnPasswordAccount — 소셜 콜백이 거절할 로그인(12-11)', () => {
    it('아이디 계정에 구글이 붙었으면 거절 대상 — 두 신호 어느 쪽으로 와도', () => {
        expect(isSocialOnPasswordAccount({ identities: [{ provider: 'email' }, { provider: 'google' }] })).toBe(true)
        expect(isSocialOnPasswordAccount({ providers: ['email', 'google'] })).toBe(true)
        expect(isSocialOnPasswordAccount({ identities: [{ provider: 'google' }], providers: ['email'] })).toBe(true)
    })

    it('구글 전용 계정은 통과한다', () => {
        expect(isSocialOnPasswordAccount({ identities: [{ provider: 'google' }], providers: ['google'] })).toBe(false)
    })

    it('아이디 전용 계정은 소셜이 아니다', () => {
        expect(isSocialOnPasswordAccount({ providers: ['email'] })).toBe(false)
    })

    it('신호가 없으면 막지 않는다 — hasPasswordIdentity와 반대 방향', () => {
        expect(isSocialOnPasswordAccount({})).toBe(false)
        expect(isSocialOnPasswordAccount({ identities: null, providers: null })).toBe(false)
    })
})

describe('hasPasswordIdentity — 비밀번호 변경 폼을 내보일지 가르는 술어', () => {
    it('구글 전용 계정은 비밀번호가 없다 (app_metadata 실측 모양)', () => {
        expect(hasPasswordIdentity({ providers: ['google'] })).toBe(false)
    })

    it('identities 쪽만 와도 같은 판정이다 — 두 신호 중 하나에만 걸지 않는다', () => {
        expect(hasPasswordIdentity({ identities: [{ provider: 'google' }] })).toBe(false)
    })

    it('이메일 가입 회원은 폼을 그대로 본다', () => {
        expect(hasPasswordIdentity({ providers: ['email'] })).toBe(true)
    })

    it('구글을 연결한 이메일 회원도 비밀번호가 있다 — 합집합으로 읽는다', () => {
        expect(hasPasswordIdentity({ providers: ['email', 'google'] })).toBe(true)
    })

    it('두 신호가 어긋나도 합집합이라 비밀번호를 놓치지 않는다', () => {
        const signals = { identities: [{ provider: 'email' }], providers: ['google'] }
        expect(hasPasswordIdentity(signals)).toBe(true)
        expect(authProviders(signals).sort()).toEqual(['email', 'google'])
    })

    it('⚠ 신호가 없으면 true다 — 모른다고 기존 회원의 비밀번호 변경을 빼앗지 않는다', () => {
        expect(hasPasswordIdentity({})).toBe(true)
        expect(hasPasswordIdentity({ identities: null, providers: undefined })).toBe(true)
        expect(hasPasswordIdentity({ providers: [] })).toBe(true)
    })

    it('모르는 provider만 있으면 비밀번호는 없다고 본다', () => {
        expect(hasPasswordIdentity({ providers: ['apple'] })).toBe(false)
    })
})

describe('SOCIAL_PROVIDERS — provider 목록의 단일 출처', () => {
    it('버튼은 켜진 provider만, 목록 순서대로 — 카카오가 먼저(12-25에 켰다)', () => {
        expect(enabledSocialProviders().map((p) => p.id)).toEqual(['kakao', 'google'])
        expect(SOCIAL_PROVIDERS.map((p) => p.id)).toEqual(['kakao', 'google'])
    })

    it('액션은 켜진 provider만 받는다 — 모르는 값은 거절', () => {
        expect(isEnabledSocialProvider('google')).toBe(true)
        for (const v of ['apple', 'email', '', null, undefined, 1]) expect(isEnabledSocialProvider(v), String(v)).toBe(false)
    })

    it('실명을 주는 provider만 이름 칸을 미리 채운다 — 카카오는 닉네임이다', () => {
        expect(providesRealName('google')).toBe(true)
        for (const v of ['kakao', 'email', 'apple', null, undefined]) expect(providesRealName(v), String(v)).toBe(false)
    })
})

describe('socialAuthQueryParams — 인가 주소의 scope 갈아 끼우기(12-25)', () => {
    it('카카오는 이메일 동의항목 없이 닉네임·프로필 사진만 요청한다 — account_email이 섞이면 KOE205', () => {
        expect(socialAuthQueryParams('kakao')).toEqual({ scope: 'profile_nickname profile_image' })
        expect(socialAuthQueryParams('kakao')?.scope).not.toContain('account_email')
    })

    it('구글은 Supabase 기본값 그대로 — 쿼리를 덧붙이지 않는다', () => {
        expect(socialAuthQueryParams('google')).toBeUndefined()
    })
})

describe('socialProviderLabel — 문장에 넣을 이름', () => {
    it('구글·카카오는 한글 이름을 돌려준다', () => {
        expect(socialProviderLabel({ providers: ['google'] })).toBe('구글')
        expect(socialProviderLabel({ providers: ['kakao'] })).toBe('카카오')
    })

    it('모르는 provider나 신호 없음이면 null — 호출부가 폴백을 고른다', () => {
        expect(socialProviderLabel({ providers: ['apple'] })).toBeNull()
        expect(socialProviderLabel({})).toBeNull()
    })

    it('email은 소셜 이름이 아니다', () => {
        expect(socialProviderLabel({ providers: ['email'] })).toBeNull()
    })
})

describe('kakaoUserIdOf — 탈퇴 때 연결 해제에 쓸 카카오 회원번호(12-25)', () => {
    it('카카오 identity의 provider_id → sub → id 순으로 읽는다', () => {
        expect(kakaoUserIdOf([{ provider: 'kakao', id: '111', identity_data: { provider_id: '4012345678', sub: '222' } }])).toBe('4012345678')
        expect(kakaoUserIdOf([{ provider: 'kakao', identity_data: { sub: '4012345678' } }])).toBe('4012345678')
        expect(kakaoUserIdOf([{ provider: 'kakao', id: '4012345678' }])).toBe('4012345678')
    })

    it('카카오 identity가 없으면 null — 구글·아이디 계정은 카카오를 부르지 않는다', () => {
        expect(kakaoUserIdOf([{ provider: 'google', id: '1045709996044742', identity_data: { sub: '1045709996044742' } }])).toBeNull()
        expect(kakaoUserIdOf([{ provider: 'email', id: 'x' }])).toBeNull()
        expect(kakaoUserIdOf(null)).toBeNull()
        expect(kakaoUserIdOf(undefined)).toBeNull()
    })

    it('숫자가 아닌 값은 보내지 않는다 — identity uuid가 id 자리에 와도', () => {
        expect(kakaoUserIdOf([{ provider: 'kakao', id: '0b6f8a52-1d0e-4a7b-9a6e-2f1f0c1d2e3f', identity_data: {} }])).toBeNull()
        expect(kakaoUserIdOf([{ provider: 'kakao', identity_data: { provider_id: 4012345678 } }])).toBeNull()
    })
})
