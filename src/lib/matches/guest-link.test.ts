import { describe, expect, it } from 'vitest'

import { findGuestNameByRef, guestLinkPath, guestLinkRef, parseInviteLanding } from './guest-link'

const TOKEN = 'AbCdEfGh12345678AbCdEfGh12345678'

describe('비회원 전용 초대 링크의 꼬리표', () => {
    it('같은 토큰·이름이면 같은 값 — 12자 16진수, 이름도 id도 들어 있지 않다', () => {
        const ref = guestLinkRef(TOKEN, '게스트A')
        expect(ref).toMatch(/^[0-9a-f]{12}$/)
        expect(guestLinkRef(TOKEN, '게스트A')).toBe(ref)
        expect(guestLinkPath(TOKEN, '게스트A')).toBe(`/matches/join/${TOKEN}?g=${ref}`)
        expect(encodeURIComponent(guestLinkPath(TOKEN, '게스트A'))).not.toContain(encodeURIComponent('게스트A'))
    })

    it('이름이 다르거나 매칭(토큰)이 다르면 다른 값 — 한 매칭의 링크를 다른 매칭에 쓸 수 없다', () => {
        expect(guestLinkRef(TOKEN, '게스트A')).not.toBe(guestLinkRef(TOKEN, '게스트B'))
        expect(guestLinkRef(TOKEN, '게스트A')).not.toBe(guestLinkRef(`${TOKEN.slice(0, 31)}9`, '게스트A'))
        // 토큰과 이름의 경계가 섞이지 않는다
        expect(guestLinkRef('abcdefgh', 'ij')).not.toBe(guestLinkRef('abcdefghi', 'j'))
    })

    it('꼬리표 → 명단의 이름. 명단에 없거나 모양이 다르면 null', () => {
        const names = ['게스트A', '게스트B', '김손님']
        expect(findGuestNameByRef(TOKEN, names, guestLinkRef(TOKEN, '게스트B'))).toBe('게스트B')
        expect(findGuestNameByRef(TOKEN, ['게스트A'], guestLinkRef(TOKEN, '게스트B'))).toBeNull() // 승계됐거나 빠진 자리
        expect(findGuestNameByRef(TOKEN, names, '게스트A')).toBeNull() // 이름을 그대로 넣어도 통하지 않는다
        expect(findGuestNameByRef(TOKEN, names, 'zzzzzzzzzzzz')).toBeNull()
        expect(findGuestNameByRef(TOKEN, names, '')).toBeNull()
        expect(findGuestNameByRef(TOKEN, names, null)).toBeNull()
    })
})

describe('next에 실린 초대 링크', () => {
    it('공용 링크와 전용 링크를 읽는다', () => {
        expect(parseInviteLanding(`/matches/join/${TOKEN}`)).toEqual({ token: TOKEN, ref: undefined })
        expect(parseInviteLanding(`/matches/join/${TOKEN}?g=0123456789ab`)).toEqual({ token: TOKEN, ref: '0123456789ab' })
        // 꼬리표가 비었거나 모양이 달라도 착지 주소다 — 이름을 찾는 쪽이 거른다(라우트 핸들러 주소로 redirect하지 않게)
        expect(parseInviteLanding(`/matches/join/${TOKEN}?g=`)).toEqual({ token: TOKEN, ref: undefined })
        expect(parseInviteLanding(`/matches/join/${TOKEN}?g=XYZ`)).toEqual({ token: TOKEN, ref: 'XYZ' })
    })

    it('다른 화면의 next는 건드리지 않는다', () => {
        expect(parseInviteLanding('/matches/abc')).toBeNull()
        expect(parseInviteLanding('/home')).toBeNull()
        expect(parseInviteLanding(`/matches/join/${TOKEN}/x`)).toBeNull()
        expect(parseInviteLanding(`/matches/join/${TOKEN}?g=0123456789ab&x=1`)).toBeNull()
        expect(parseInviteLanding('/matches/join/short')).toBeNull()
    })
})
