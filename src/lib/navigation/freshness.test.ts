import { describe, expect, it } from 'vitest'

import {
    AUTO_REFRESH_GAP_MS, FRESH_FOR_MS, OWN_REFRESH_WINDOW_MS, RETURN_AFTER_HIDDEN_MS,
    arrivalFreshness, canAutoRefresh, clockOffset, isOwnRefresh, isReadingPath, shouldRefreshOnReturn,
} from '@/lib/navigation/freshness'

const T = 1_800_000_000_000

describe('clockOffset — 기기 시각과 서버 시각의 차', () => {
    it('처음 본 값을 그대로 쓴다', () => {
        expect(clockOffset(null, T + 500, T)).toBe(500)
    })
    it('더 작은 값이 나오면 그것으로 바꾼다 — 오는 데 걸린 시간이 덜 섞인 값이다', () => {
        expect(clockOffset(500, T + 10_120, T + 10_000)).toBe(120)
    })
    it('받아 둔 지 오래된 화면에서 본 큰 값은 버린다', () => {
        expect(clockOffset(120, T + 200_000, T + 1_000)).toBe(120)
    })
    it('기기 시계가 느려 차가 음수여도 최솟값 규칙은 같다', () => {
        expect(clockOffset(-3_000, T - 3_400, T)).toBe(-3_400)
    })
})

describe('arrivalFreshness — 도착한 화면이 낡았나', () => {
    it('방금 서버에서 받은 화면은 새것이다', () => {
        expect(arrivalFreshness({ renderedAt: T, lastWriteAt: T - 5_000, serverNow: T + 200 })).toBe('fresh')
    })
    it('같은 요청에서 그려진 셸과 본문은 시각이 같다 — 쓰기 직후의 그 화면은 다시 받지 않는다', () => {
        expect(arrivalFreshness({ renderedAt: T, lastWriteAt: T, serverNow: T + 100 })).toBe('fresh')
    })
    it('내가 쓰기 전에 받아 둔 화면은 나이와 상관없이 다시 받는다', () => {
        expect(arrivalFreshness({ renderedAt: T - 2_000, lastWriteAt: T, serverNow: T + 500 })).toBe('before-write')
    })
    it(`받아 둔 지 ${FRESH_FOR_MS / 1000}초가 넘으면 다시 받는다`, () => {
        expect(arrivalFreshness({ renderedAt: T, lastWriteAt: null, serverNow: T + FRESH_FOR_MS })).toBe('fresh')
        expect(arrivalFreshness({ renderedAt: T, lastWriteAt: null, serverNow: T + FRESH_FOR_MS + 1 })).toBe('old')
    })
    it('쓰기 기록이 없으면 나이만 본다', () => {
        expect(arrivalFreshness({ renderedAt: T, lastWriteAt: null, serverNow: T + 1_000 })).toBe('fresh')
    })
})

describe('canAutoRefresh · isOwnRefresh', () => {
    it('처음이면 받는다', () => {
        expect(canAutoRefresh(undefined, T)).toBe(true)
    })
    it('방금 받은 주소는 건너뛴다 — 되풀이 방지', () => {
        expect(canAutoRefresh(T, T + AUTO_REFRESH_GAP_MS - 1)).toBe(false)
        expect(canAutoRefresh(T, T + AUTO_REFRESH_GAP_MS)).toBe(true)
    })
    it('내가 부른 다시 받기 직후에 온 셸은 쓰기가 아니다', () => {
        expect(isOwnRefresh(T, T + 800)).toBe(true)
    })
    it('부른 적이 없거나 너무 오래 전이면 쓰기로 본다', () => {
        expect(isOwnRefresh(null, T)).toBe(false)
        expect(isOwnRefresh(T, T + OWN_REFRESH_WINDOW_MS)).toBe(false)
    })
})

describe('isReadingPath — 저절로 다시 받아도 되는 화면', () => {
    it.each(['/home', '/matches', '/games', '/ranking', '/community', '/messages', '/me/notifications', '/home/'])('%s 는 읽는 화면이다', (path) => {
        expect(isReadingPath(path)).toBe(true)
    })
    it('통계는 읽는 화면이다 — 내 것도 남의 것도', () => {
        expect(isReadingPath('/profile/827441d2-d2b9-4576-a3bc-b3d663c40e52')).toBe(true)
    })
    it.each([
        '/record', '/matches/new', '/matches/abc', '/matches/abc/edit', '/community/new', '/community/abc', '/community/abc/edit',
        '/messages/abc', '/games/abc/edit', '/profile/settings', '/profile', '/admin/reports', '/invite/token', '/',
    ])('%s 는 건드리지 않는다 — 적는 화면이거나 입력 칸이 있다', (path) => {
        expect(isReadingPath(path)).toBe(false)
    })
})

describe('shouldRefreshOnReturn — 숨어 있다 돌아왔을 때', () => {
    const base = { hiddenMs: RETURN_AFTER_HIDDEN_MS, pathname: '/home', online: true }
    it('읽는 화면에 오래 숨었다 돌아오면 받는다', () => {
        expect(shouldRefreshOnReturn(base)).toBe(true)
    })
    it('잠깐 숨었으면 그대로 둔다', () => {
        expect(shouldRefreshOnReturn({ ...base, hiddenMs: RETURN_AFTER_HIDDEN_MS - 1 })).toBe(false)
    })
    it('적는 화면은 그대로 둔다', () => {
        expect(shouldRefreshOnReturn({ ...base, pathname: '/record' })).toBe(false)
    })
    it('회선이 끊겼으면 받지 않는다 — 실패한 요청은 화면을 문서째 다시 열어 버린다', () => {
        expect(shouldRefreshOnReturn({ ...base, online: false })).toBe(false)
    })
})
