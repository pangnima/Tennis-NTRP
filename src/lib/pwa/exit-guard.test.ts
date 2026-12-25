import { describe, expect, it } from 'vitest'

import {
    EXIT_ARM_MS,
    EXIT_GUARD_KEY,
    hasExitGuard,
    isGuardDevice,
    isTabRootPath,
    nextExitAction,
    withExitGuard,
} from './exit-guard'

const ME = 'u1'
const base = { device: true, tabRoot: true, sheetOpen: false, armedAt: 0, now: 10_000 }

describe('탭의 뿌리 — 가드가 서는 자리(12-15 · 허브는 12-25)', () => {
    it('홈 · 매칭 리스트', () => {
        expect(isTabRootPath('/home', ME)).toBe(true)
        expect(isTabRootPath('/matches', ME)).toBe(true)
    })

    it('허브의 화면들도 뿌리다 — 허브 탭은 `replace`라 형제 화면에서 뒤로가기 한 번에 앱이 닫힌다', () => {
        // 모임(친구 · 커뮤니티 — 클럽은 스위치가 켜진 배포에서만이라 여기서 묻지 않는다) · 내 기록(통계 · 경기 결과 · 랭킹)
        for (const path of ['/profile/friends', '/community', '/profile/u1', '/games', '/ranking']) {
            expect(isTabRootPath(path, ME), path).toBe(true)
        }
    })

    it('상세·하위 화면은 뿌리가 아니다 — 한 번에 돌아간다', () => {
        for (const path of ['/matches/abc', '/matches/new', '/community/new', '/community/p1', '/record', '/games/g1/edit', '/profile/friends/groups', '/weekly', '/messages', '/messages/u2', '/profile/settings', '/profile/rackets', '/']) {
            expect(isTabRootPath(path, ME), path).toBe(false)
        }
    })

    it('남의 통계는 내 통계의 뿌리가 아니다', () => {
        expect(isTabRootPath('/profile/u2', ME)).toBe(false)
    })

    it('끝 빗금 하나는 같은 자리로 본다', () => {
        expect(isTabRootPath('/home/', ME)).toBe(true)
        expect(isTabRootPath('/matches/', ME)).toBe(true)
        expect(isTabRootPath('/games/', ME)).toBe(true)
    })
})

describe('가드의 대상 기기', () => {
    it('좁은 화면(md 미만) 또는 홈 화면 앱이면 손가락 기기다', () => {
        expect(isGuardDevice({ narrow: true, standalone: false })).toBe(true)
        expect(isGuardDevice({ narrow: false, standalone: true })).toBe(true)
        expect(isGuardDevice({ narrow: true, standalone: true })).toBe(true)
    })

    it('PC 브라우저의 뒤로가기는 가로채지 않는다', () => {
        expect(isGuardDevice({ narrow: false, standalone: false })).toBe(false)
    })
})

describe('가드 히스토리 칸의 표식', () => {
    it('표식이 참인 칸만 가드 칸이다', () => {
        expect(hasExitGuard({ [EXIT_GUARD_KEY]: true })).toBe(true)
        expect(hasExitGuard({ [EXIT_GUARD_KEY]: false })).toBe(false)
        expect(hasExitGuard({ __NA: true })).toBe(false)
        expect(hasExitGuard(null)).toBe(false)
        expect(hasExitGuard(undefined)).toBe(false)
        expect(hasExitGuard('x')).toBe(false)
    })

    it('표식을 더해도 Next의 상태(__NA·라우터 트리)와 다른 앱 상태는 그대로 둔다', () => {
        const before = { __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: { tree: 1 }, other: 'keep' }
        const after = withExitGuard(before)
        expect(after).toEqual({ ...before, [EXIT_GUARD_KEY]: true })
        expect(hasExitGuard(after)).toBe(true)
        // 원래 객체는 건드리지 않는다
        expect(hasExitGuard(before)).toBe(false)
    })

    it('상태가 비어 있어도 표식만 있는 칸을 만든다', () => {
        expect(withExitGuard(null)).toEqual({ [EXIT_GUARD_KEY]: true })
        expect(hasExitGuard(withExitGuard(null))).toBe(true)
    })
})

describe('뒤로가기가 왔을 때', () => {
    it('손가락 기기가 아니면 개입하지 않는다', () => {
        expect(nextExitAction({ ...base, device: false })).toBe('ignore')
    })

    it('탭의 뿌리가 아니면 개입하지 않는다', () => {
        expect(nextExitAction({ ...base, tabRoot: false })).toBe('ignore')
    })

    it('셸의 시트(기록 시트 · 내 허브)가 열려 있으면 시트를 먼저 닫는다 — 뿌리가 아니어도', () => {
        expect(nextExitAction({ ...base, sheetOpen: true })).toBe('close-sheet')
        expect(nextExitAction({ ...base, sheetOpen: true, tabRoot: false })).toBe('close-sheet')
        expect(nextExitAction({ ...base, sheetOpen: true, device: false })).toBe('ignore')
    })

    it('처음 뒤로가기는 토스트를 띄우고 가드를 다시 세운다', () => {
        expect(nextExitAction(base)).toBe('arm')
    })

    it('2초 안의 두 번째 뒤로가기는 실제로 나간다', () => {
        expect(nextExitAction({ ...base, armedAt: 10_000 })).toBe('leave')
        expect(nextExitAction({ ...base, armedAt: 9_000, now: 10_000 })).toBe('leave')
        expect(nextExitAction({ ...base, armedAt: 10_000, now: 10_000 + EXIT_ARM_MS - 1 })).toBe('leave')
    })

    it('2초가 지나면 다시 처음이다 — 토스트를 다시 띄운다', () => {
        expect(nextExitAction({ ...base, armedAt: 10_000, now: 10_000 + EXIT_ARM_MS })).toBe('arm')
        expect(nextExitAction({ ...base, armedAt: 1, now: 10_000 })).toBe('arm')
    })

    it('문구와 기다리는 시간은 한 곳에서 정한다', () => {
        expect(EXIT_ARM_MS).toBe(2000)
        expect(EXIT_GUARD_KEY).toBe('__ntrpExitGuard')
    })
})
