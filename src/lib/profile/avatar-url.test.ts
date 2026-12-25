import { describe, expect, it } from 'vitest'
import { secureAvatarUrl } from './avatar-url'

describe('secureAvatarUrl — provider 사진 주소를 https로(12-25 카카오)', () => {
    it('http 주소는 https로 바꾼다', () => {
        expect(secureAvatarUrl('http://k.kakaocdn.net/dn/a/img_640x640.jpg')).toBe('https://k.kakaocdn.net/dn/a/img_640x640.jpg')
    })

    it('이미 https이거나 없으면 null — 쓸 것이 없다', () => {
        expect(secureAvatarUrl('https://lh3.googleusercontent.com/a/x=s96-c')).toBeNull()
        expect(secureAvatarUrl(null)).toBeNull()
        expect(secureAvatarUrl('')).toBeNull()
    })
})
