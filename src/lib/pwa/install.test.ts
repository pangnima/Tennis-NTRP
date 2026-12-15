import { describe, expect, it } from 'vitest'

import { IOS_INSTALL_GUIDE, IOS_INSTALL_STEPS, installMode, isIosSafari } from './install'

const IPHONE_SAFARI = {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
    platform: 'iPhone',
    maxTouchPoints: 5,
}
const IPAD_SAFARI = {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
    platform: 'MacIntel',
    maxTouchPoints: 5,
}
const DESKTOP_CHROME = {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
    platform: 'MacIntel',
    maxTouchPoints: 0,
}

describe('installMode', () => {
    const base = { standalone: false, iosSafari: false, canPrompt: false }

    it('설치 창을 줄 수 있는 브라우저는 [앱 설치]', () => {
        expect(installMode({ ...base, canPrompt: true })).toBe('prompt')
    })

    it('아이폰 사파리는 안내 시트', () => {
        expect(installMode({ ...base, iosSafari: true })).toBe('ios_guide')
    })

    it('이미 설치한 앱에서는 버튼도 배너도 없다', () => {
        expect(installMode({ ...base, standalone: true, canPrompt: true })).toBe('hidden')
        expect(installMode({ ...base, standalone: true, iosSafari: true })).toBe('hidden')
    })

    it('설치할 길이 없는 기기(파이어폭스 PC · 아이폰의 다른 브라우저)에는 그리지 않는다', () => {
        expect(installMode(base)).toBe('hidden')
    })
})

describe('isIosSafari', () => {
    it('아이폰·아이패드의 사파리', () => {
        expect(isIosSafari(IPHONE_SAFARI)).toBe(true)
        expect(isIosSafari(IPAD_SAFARI)).toBe(true)
    })

    it('아이폰의 다른 브라우저는 아니다 — 「홈 화면에 추가」가 없다', () => {
        expect(isIosSafari({ ...IPHONE_SAFARI, userAgent: `${IPHONE_SAFARI.userAgent} CriOS/126.0` })).toBe(false)
        expect(isIosSafari({ ...IPHONE_SAFARI, userAgent: `${IPHONE_SAFARI.userAgent} FxiOS/126.0` })).toBe(false)
        expect(isIosSafari({ ...IPHONE_SAFARI, userAgent: `${IPHONE_SAFARI.userAgent} EdgiOS/126.0` })).toBe(false)
    })

    it('맥·PC의 사파리·크롬은 아니다(손가락 점 없음)', () => {
        expect(isIosSafari({ ...DESKTOP_CHROME, userAgent: DESKTOP_CHROME.userAgent.replace('Chrome/126.0 Safari/537.36', 'Version/17.2 Safari/605.1.15') })).toBe(false)
        expect(isIosSafari(DESKTOP_CHROME)).toBe(false)
    })
})

describe('아이폰 설치 안내', () => {
    it('순서 넷 — 공유 → 홈 화면에 추가 → 앱으로 열기 → 알림', () => {
        expect(IOS_INSTALL_GUIDE.steps).toHaveLength(4)
        expect(IOS_INSTALL_GUIDE.steps[0].body).toContain('공유')
        expect(IOS_INSTALL_GUIDE.steps[1].title).toContain('홈 화면에 추가')
        expect(IOS_INSTALL_GUIDE.steps[3].body).toContain('알림')
        expect(IOS_INSTALL_GUIDE.summary).toContain('16.4')
    })

    it('한 줄 요약도 같은 순서를 말한다', () => {
        expect(IOS_INSTALL_STEPS).toContain('공유')
        expect(IOS_INSTALL_STEPS).toContain('홈 화면에 추가')
        expect(IOS_INSTALL_STEPS).toContain('로그인')
        expect(IOS_INSTALL_STEPS).toContain('알림')
    })
})
