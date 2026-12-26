import { describe, expect, it } from 'vitest'

import {
    bracketNavItem,
    buildSideItems,
    buildTabItems,
    groupHubTabs,
    guideNavItem,
    isNavItemActive,
    isNavItemRoot,
    NAV_LABEL,
    navPrefetch,
    RECORD_PATH,
    recordHubTabs,
    toolNavItems,
} from './nav-items'

/** 클럽이 열린 배포(운영 · 프리뷰)가 기준이다 — 닫힌 배포는 아래에서 따로 본다 */
const tabs = buildTabItems('u1', true)
const closedTabs = buildTabItems('u1', false)
const side = buildSideItems('u1', true)
const active = (pathname: string, items = tabs) => items.filter((t) => isNavItemActive(t, pathname)).map((t) => t.label)

describe('하단 탭 — 다섯 칸(12-25)', () => {
    it('홈 · 매칭 · 기록(가운데 시트) · 모임 · 내 기록', () => {
        expect(tabs.map((t) => t.tabLabel ?? t.label)).toEqual(['홈', '매칭', '기록', '모임', '내 기록'])
        expect(tabs.map((t) => t.label)).toEqual([NAV_LABEL.home, NAV_LABEL.matchesTab, NAV_LABEL.record, NAV_LABEL.group, NAV_LABEL.records])
    })

    it('가운데 칸은 페이지가 아니라 시트를 연다 — 어느 화면에서도 켜지지 않는다', () => {
        const middle = tabs[2]
        expect(middle.opensSheet).toBe(true)
        expect(middle.href).toBe(RECORD_PATH)
        expect(isNavItemActive(middle, '/record')).toBe(false)
        expect(isNavItemActive(middle, '/home')).toBe(false)
        expect(tabs.filter((t) => t.opensSheet)).toHaveLength(1)
    })

    it('탭이 가는 곳 — 주소는 하나도 바뀌지 않았다', () => {
        expect(tabs.map((t) => t.href)).toEqual(['/home', '/matches', RECORD_PATH, '/clubs', '/profile/u1'])
    })

    it('탭 이름은 다섯 칸에 한 줄로 들어간다 — 360px(한 칸 72px)에서 다섯 자까지', () => {
        for (const t of tabs) expect((t.tabLabel ?? t.label).length).toBeLessThanOrEqual(5)
    })

    it('메뉴의 칸은 「매칭」, 화면의 이름은 「매칭 리스트」 그대로', () => {
        expect(NAV_LABEL.matchesTab).toBe('매칭')
        expect(NAV_LABEL.matches).toBe('매칭 리스트')
    })
})

describe('메뉴 활성 판정 — 한 경로에 탭은 하나만 켜진다', () => {
    it('홈 · 매칭', () => {
        expect(active('/home')).toEqual([NAV_LABEL.home])
        expect(active('/matches')).toEqual([NAV_LABEL.matchesTab])
        expect(active('/matches/abc')).toEqual([NAV_LABEL.matchesTab])
        // 기록 화면은 탭이 아니라 가운데 시트의 몫이다 — 어느 탭도 켜지지 않는다
        expect(active('/record')).toEqual([])
    })

    it('모임 — 클럽 · 친구 · 커뮤니티와 그 하위 화면', () => {
        for (const path of ['/clubs', '/clubs/abc', '/clubs/abc/recurring', '/profile/friends', '/profile/friends/groups', '/community', '/community/new', '/community/p1']) {
            expect(active(path), path).toEqual([NAV_LABEL.group])
        }
    })

    it('내 기록 — 내 통계 · 경기 결과 · 랭킹 · 주간 리포트', () => {
        for (const path of ['/profile/u1', '/games', '/games/g1/edit', '/ranking', '/weekly']) {
            expect(active(path), path).toEqual([NAV_LABEL.records])
        }
    })

    it('사이드바 「도구」 — 대진표 만들기 · 주간 리포트 · 사용 가이드 순서(12-26)', () => {
        expect(toolNavItems.map((item) => item.href)).toEqual(['/bracket', '/weekly', '/guide'])
        expect(toolNavItems.map((item) => item.label)).toEqual([NAV_LABEL.bracket, NAV_LABEL.weekly, NAV_LABEL.guide])
    })

    it('사이드바에서는 /weekly에 「주간 리포트」만 켜진다 — 「내 기록」과 두 줄이 함께 켜지지 않는다', () => {
        const lit = [...buildSideItems('u1', true), ...toolNavItems].filter((item) => isNavItemActive(item, '/weekly')).map((item) => item.label)
        expect(lit).toEqual([NAV_LABEL.weekly])
    })

    it('남의 통계에서는 「내 기록」이 켜지지 않는다 — 내 것이 아니다', () => {
        expect(active('/profile/someone-else')).toEqual([])
    })

    it('내 정보 · 내 라켓 · 쪽지 · 알림에서는 어느 탭도 켜지지 않는다', () => {
        for (const path of ['/profile/settings', '/profile/rackets', '/profile/rackets/new', '/messages', '/messages/u2', '/me/notifications', '/bracket', '/guide']) {
            expect(active(path), path).toEqual([])
        }
    })

    it('접두사가 같은 다른 경로에 걸리지 않는다', () => {
        expect(active('/matches-old')).toEqual([])
        expect(active('/homepage')).toEqual([])
        expect(active('/clubsx')).toEqual([])
        expect(active('/profile/u12')).toEqual([])
    })
})

describe('허브 — 제목 자리의 탭이 읽는 목록', () => {
    it('모임 = 클럽 · 친구 · 커뮤니티', () => {
        expect(groupHubTabs(true).map((t) => [t.key, t.label, t.href])).toEqual([
            ['clubs', NAV_LABEL.clubs, '/clubs'],
            ['friends', NAV_LABEL.friends, '/profile/friends'],
            ['community', NAV_LABEL.community, '/community'],
        ])
    })

    it('내 기록 = 통계 · 경기 결과 · 랭킹', () => {
        expect(recordHubTabs('u1').map((t) => [t.key, t.label, t.href])).toEqual([
            ['stats', NAV_LABEL.stats, '/profile/u1'],
            ['games', NAV_LABEL.games, '/games'],
            ['ranking', NAV_LABEL.ranking, '/ranking'],
        ])
    })

    it('셋째 탭의 이름은 「커뮤니티」다 — 화면 제목 · 홈의 「커뮤니티 최근 글」과 같은 말(오너 결정 12-25)', () => {
        expect(groupHubTabs(true)[2].label).toBe('커뮤니티')
    })
})

describe('클럽 스위치가 꺼진 배포', () => {
    it('모임은 커뮤니티로 가고, 허브 탭에 클럽이 없다', () => {
        const group = closedTabs[3]
        expect(group.label).toBe(NAV_LABEL.group)
        expect(group.href).toBe('/community')
        expect(groupHubTabs(false).map((t) => t.key)).toEqual(['friends', 'community'])
    })

    it('클럽 주소에서는 모임이 켜지지 않는다 — 그 화면이 없는 배포다', () => {
        expect(active('/clubs', closedTabs)).toEqual([])
        expect(active('/community', closedTabs)).toEqual([NAV_LABEL.group])
        expect(active('/profile/friends', closedTabs)).toEqual([NAV_LABEL.group])
    })
})

describe('사이드바 — 다섯(12-25)', () => {
    it('홈 · 매칭 · 모임 · 내 기록 · 쪽지', () => {
        expect(side.map((i) => i.label)).toEqual([NAV_LABEL.home, NAV_LABEL.matchesTab, NAV_LABEL.group, NAV_LABEL.records, NAV_LABEL.messages])
        expect(buildSideItems('u1', false)).toHaveLength(5)
    })

    it('쪽지는 쪽지함과 대화에서 켜진다', () => {
        expect(active('/messages', side)).toEqual([NAV_LABEL.messages])
        expect(active('/messages/u2', side)).toEqual([NAV_LABEL.messages])
    })

    it('한 경로에 켜지는 줄은 하나까지다', () => {
        for (const path of ['/home', '/matches/abc', '/clubs/abc', '/profile/friends', '/community/p1', '/profile/u1', '/games', '/ranking', '/messages/u2', '/profile/settings', '/profile/u2']) {
            expect(active(path, side).length, path).toBeLessThanOrEqual(1)
        }
    })

    it('기록(맨 위 버튼) · 내 정보 · 가이드 · 대진표는 메뉴에 없다 — 헤더의 아바타(내 허브)가 맡는다', () => {
        const labels = [...side, ...tabs].map((i) => i.label)
        for (const gone of [NAV_LABEL.settings, NAV_LABEL.guide, NAV_LABEL.bracket, NAV_LABEL.friends, NAV_LABEL.clubs, NAV_LABEL.games, NAV_LABEL.ranking]) {
            expect(labels, gone).not.toContain(gone)
        }
        expect(side.map((i) => i.label)).not.toContain(NAV_LABEL.record)
        expect(guideNavItem.href).toBe('/guide')
        expect(bracketNavItem.href).toBe('/bracket')
    })
})

describe('탭의 뿌리 — 다시 눌렀을 때 스크롤만 올릴 자리', () => {
    const root = (pathname: string, items = tabs) => items.filter((t) => isNavItemRoot(t, pathname)).map((t) => t.label)

    it('홈 · 매칭은 그 주소 하나', () => {
        expect(root('/home')).toEqual([NAV_LABEL.home])
        expect(root('/matches')).toEqual([NAV_LABEL.matchesTab])
    })

    it('허브는 화면 셋이 모두 뿌리다 — 허브 탭은 히스토리를 쌓지 않는다', () => {
        for (const path of ['/clubs', '/profile/friends', '/community']) expect(root(path), path).toEqual([NAV_LABEL.group])
        for (const path of ['/profile/u1', '/games', '/ranking']) expect(root(path), path).toEqual([NAV_LABEL.records])
    })

    it('하위 화면은 뿌리가 아니다 — 활성(켜진 탭)과 다르다', () => {
        for (const path of ['/matches/abc', '/community/new', '/clubs/abc', '/profile/friends/groups', '/games/g1/edit', '/weekly']) {
            expect(root(path), path).toEqual([])
        }
        expect(active('/matches/abc')).toEqual([NAV_LABEL.matchesTab])
        expect(active('/weekly')).toEqual([NAV_LABEL.records])
    })

    it('남의 통계는 뿌리가 아니다', () => {
        expect(root('/profile/someone-else')).toEqual([])
    })

    it('끝의 빗금 하나는 같은 자리로 본다', () => {
        expect(root('/matches/')).toEqual([NAV_LABEL.matchesTab])
        expect(root('/community/')).toEqual([NAV_LABEL.group])
    })

    it('가운데 시트 칸은 뿌리가 없다 — 페이지로 가지 않는다', () => {
        expect(root(RECORD_PATH)).toEqual([])
    })

    it('스위치가 꺼진 배포에서 클럽 주소는 뿌리가 아니다', () => {
        expect(root('/clubs', closedTabs)).toEqual([])
        expect(root('/community', closedTabs)).toEqual([NAV_LABEL.group])
    })
})

describe('통째로 받아 두기 — 지금 서 있는 뿌리는 받지 않는다', () => {
    it('다른 탭에 서 있으면 받아 둔다', () => {
        expect(tabs.filter((t) => !t.opensSheet).map((t) => navPrefetch(t, '/matches/abc'))).toEqual([true, true, true, true])
    })

    it('허브의 어느 화면에 서 있든 그 칸은 받지 않는다 — 다시 눌러도 이동하지 않는다', () => {
        const group = tabs[3]
        expect(navPrefetch(group, '/clubs')).toBeUndefined()
        expect(navPrefetch(group, '/community')).toBeUndefined()
        expect(navPrefetch(group, '/community/p1')).toBe(true)
    })

    it('쪽지(사이드바)는 통째로 받지 않는다', () => {
        expect(navPrefetch(side[4], '/home')).toBeUndefined()
    })
})
