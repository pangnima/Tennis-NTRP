import { describe, expect, it } from 'vitest'

import { detectInAppBrowser, kakaoTalkExternalUrl } from '@/lib/auth/in-app-browser'

const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const CHROME = 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'

describe('detectInAppBrowser', () => {
    it('카카오톡 안 브라우저를 알아본다', () => {
        expect(detectInAppBrowser(`${CHROME} KAKAOTALK 11.2.3`)).toBe('kakaotalk')
        expect(detectInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 KAKAOTALK/11.2.3 (INAPP)')).toBe('kakaotalk')
    })

    it('그 밖의 앱 안 브라우저는 other', () => {
        expect(detectInAppBrowser(`${SAFARI} Instagram 350.0.0.21.118`)).toBe('other')
        expect(detectInAppBrowser(`${CHROME} NAVER(inapp; search; 2000; 12.10.4)`)).toBe('other')
        expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14; SM-S921N; wv) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36')).toBe('other')
    })

    it('평범한 브라우저와 빈 값은 null', () => {
        for (const ua of [SAFARI, CHROME, '', null, undefined]) expect(detectInAppBrowser(ua)).toBeNull()
    })
})

describe('kakaoTalkExternalUrl', () => {
    it('지금 주소를 통째로 인코딩해 싣는다', () => {
        expect(kakaoTalkExternalUrl('https://a.example/login?next=/matches/join/abc')).toBe(
            'kakaotalk://web/openExternal?url=https%3A%2F%2Fa.example%2Flogin%3Fnext%3D%2Fmatches%2Fjoin%2Fabc',
        )
    })
})
