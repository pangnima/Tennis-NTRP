import { describe, expect, it } from 'vitest'

import { buildSideItems, buildTabItems, isNavItemActive, isNavItemRoot, NAV_LABEL, RECORD_PATH, utilityNavItems } from './nav-items'

const tabs = buildTabItems('u1')
const active = (pathname: string) => tabs.filter((t) => isNavItemActive(t, pathname)).map((t) => t.label)
const sideLabels = buildSideItems('u1', false).map((i) => i.label)

describe('메뉴 활성 판정 — 한 경로에 탭은 하나만 켜진다', () => {
    it('하단 탭은 다섯 — 홈 · 매칭리스트 · 기록(가운데 시트) · 커뮤니티 · 통계(12-15)', () => {
        expect(tabs.map((t) => t.label)).toEqual([NAV_LABEL.home, NAV_LABEL.matches, NAV_LABEL.record, NAV_LABEL.community, NAV_LABEL.stats])
    })

    it('가운데 칸은 페이지가 아니라 시트를 연다 — 어느 화면에서도 켜지지 않는다', () => {
        const middle = tabs[2]
        expect(middle.opensSheet).toBe(true)
        expect(middle.href).toBe(RECORD_PATH)
        expect(isNavItemActive(middle, '/record')).toBe(false)
        expect(isNavItemActive(middle, '/home')).toBe(false)
        expect(tabs.filter((t) => t.opensSheet)).toHaveLength(1)
    })

    it('각 화면', () => {
        expect(active('/home')).toEqual([NAV_LABEL.home])
        expect(active('/matches')).toEqual([NAV_LABEL.matches])
        expect(active('/matches/abc')).toEqual([NAV_LABEL.matches])
        expect(active('/community')).toEqual([NAV_LABEL.community])
        expect(active('/community/new')).toEqual([NAV_LABEL.community])
        // 기록 화면은 이제 탭이 아니라 가운데 시트의 몫이다 — 어느 탭도 켜지지 않는다
        expect(active('/record')).toEqual([])
        expect(active('/profile/u1')).toEqual([NAV_LABEL.stats])
        expect(active('/profile/someone-else')).toEqual([NAV_LABEL.stats])
    })

    it('내 정보에서는 어느 탭도 켜지지 않는다 — 통계와 겹치지 않는다', () => {
        expect(active('/profile/settings')).toEqual([])
    })

    it('접두사가 같은 다른 경로에 걸리지 않는다', () => {
        expect(active('/matches-old')).toEqual([])
        expect(active('/homepage')).toEqual([])
    })
})

describe('사이드바 — 1뎁스', () => {
    it('홈 · 매칭 리스트 · 경기 결과 · 통계 · 랭킹 · 커뮤니티 · 친구', () => {
        expect(sideLabels).toEqual([NAV_LABEL.home, NAV_LABEL.matches, NAV_LABEL.games, NAV_LABEL.stats, NAV_LABEL.ranking, NAV_LABEL.community, NAV_LABEL.friends])
    })

    it('친구(12-25)는 사이드바 · 서랍에만 선다 — 주소가 `/profile` 아래여도 통계와 함께 켜지지 않는다', () => {
        const side = buildSideItems('u1', false)
        const on = (pathname: string) => side.filter((i) => isNavItemActive(i, pathname)).map((i) => i.label)
        expect(on('/profile/friends')).toEqual([NAV_LABEL.friends])
        expect(on('/profile/friends/groups')).toEqual([NAV_LABEL.friends])
        expect(on('/profile/u1')).toEqual([NAV_LABEL.stats])
        // 하단 탭에는 친구가 없다 — 친구 화면에서는 어느 탭도 켜지지 않는다(내 정보와 같다)
        expect(tabs.map((t) => t.label)).not.toContain(NAV_LABEL.friends)
        expect(active('/profile/friends')).toEqual([])
    })

    it('클럽은 오픈 스위치가 켜졌을 때만 맨 끝에 선다(12-24) — 하단 탭에는 들지 않는다', () => {
        const open = buildSideItems('u1', true)
        expect(open.map((i) => i.label)).toEqual([...sideLabels, NAV_LABEL.clubs])
        expect(sideLabels).not.toContain(NAV_LABEL.clubs)
        expect(tabs.map((t) => t.label)).not.toContain(NAV_LABEL.clubs)
        const club = open[open.length - 1]
        expect(isNavItemActive(club, '/clubs')).toBe(true)
        expect(isNavItemActive(club, '/clubs/abc')).toBe(true)
        // 클럽 화면에서는 하단 탭이 하나도 켜지지 않는다
        expect(active('/clubs/abc')).toEqual([])
    })

    it('구분선 아래 보조 메뉴는 둘 — 사용 가이드 · 대진표 만들기(12-24). 하단 탭 다섯에는 들지 않는다', () => {
        expect(utilityNavItems.map((i) => [i.label, i.href])).toEqual([[NAV_LABEL.guide, '/guide'], [NAV_LABEL.bracket, '/bracket']])
        expect(tabs).toHaveLength(5)
        expect(tabs.map((t) => t.href)).not.toContain('/bracket')
        expect(sideLabels).not.toContain(NAV_LABEL.bracket)
        expect(utilityNavItems.filter((i) => isNavItemActive(i, '/bracket')).map((i) => i.label)).toEqual([NAV_LABEL.bracket])
        expect(active('/bracket')).toEqual([])
    })

    it('기록(CTA가 맡는다)과 내 정보(헤더의 아바타가 맡는다)는 사이드바에 없다', () => {
        expect(sideLabels).not.toContain(NAV_LABEL.record)
        expect(sideLabels).not.toContain(NAV_LABEL.settings)
        expect(tabs.map((t) => t.label)).not.toContain(NAV_LABEL.settings)
    })

    it('하단 탭은 긴 라벨 대신 짧은 이름을 쓴다', () => {
        expect(tabs.find((t) => t.label === NAV_LABEL.matches)?.tabLabel).toBe('매칭리스트')
        expect(tabs.find((t) => t.label === NAV_LABEL.record)?.tabLabel).toBe('기록')
    })

    it('탭 이름은 다섯 칸에 한 줄로 들어간다 — 360px(한 칸 72px)에서 다섯 자까지', () => {
        for (const t of tabs) expect((t.tabLabel ?? t.label).length).toBeLessThanOrEqual(5)
    })
})

describe('탭의 뿌리 — 다시 눌렀을 때 스크롤만 올릴 자리(12-15)', () => {
    const root = (pathname: string) => tabs.filter((t) => isNavItemRoot(t, pathname)).map((t) => t.label)

    it('뿌리에서는 그 탭 하나만 참 — 나머지 탭은 하위 화면으로 간다', () => {
        expect(root('/home')).toEqual([NAV_LABEL.home])
        expect(root('/matches')).toEqual([NAV_LABEL.matches])
        expect(root('/community')).toEqual([NAV_LABEL.community])
        expect(root('/profile/u1')).toEqual([NAV_LABEL.stats])
    })

    it('하위 화면은 뿌리가 아니다 — 활성(켜진 탭)과 다르다', () => {
        expect(root('/matches/abc')).toEqual([])
        expect(root('/community/new')).toEqual([])
        expect(active('/matches/abc')).toEqual([NAV_LABEL.matches])
    })

    it('남의 통계는 통계 탭의 뿌리가 아니다 — 누르면 내 통계로 옮겨 간다', () => {
        expect(root('/profile/someone-else')).toEqual([])
        expect(active('/profile/someone-else')).toEqual([NAV_LABEL.stats])
    })

    it('끝의 빗금 하나는 같은 자리로 본다', () => {
        expect(root('/matches/')).toEqual([NAV_LABEL.matches])
        expect(root('/home/')).toEqual([NAV_LABEL.home])
    })

    it('가운데 시트 칸은 뿌리가 없다 — 페이지로 가지 않는다', () => {
        expect(root(RECORD_PATH)).toEqual([])
    })
})
