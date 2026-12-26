import { BarChart3, BookOpen, CalendarDays, CalendarRange, Home, Mail, Table2, Users } from 'lucide-react'

import { TennisBallMark } from '@/components/common/tennis-ball-mark'
import { CLUBS_PATH } from '@/lib/clubs/club'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { FRIENDS_PATH } from '@/lib/friends/friend'

/**
 * 메뉴의 단일 출처(Week 72 재구축 · 12-25 개편).
 *
 * **모바일 하단 탭 다섯 · PC 사이드바 다섯**(12-25 오너 결정 — 메뉴가 열둘까지 늘어 갈래를 다시 묶었다):
 *   · 하단 탭: **홈 · 매칭 · 기록(가운데 — 테니스공을 얹은 솟은 원) · 모임 · 내 기록**
 *   · 사이드바: **홈 · 매칭 · 모임 · 내 기록 · 쪽지**(맨 위에 버튼 둘 — 게임 기록하기 · 매칭 만들기)
 *
 * **모임**과 **내 기록**은 화면 하나가 아니라 **허브**다 — 화면 셋을 제목 자리의 탭(`HubTabs`)으로 오간다:
 *   · 모임 = 클럽(`/clubs` — 오픈 스위치가 켜진 배포에서만) · 친구(`/profile/friends`) · 커뮤니티(`/community`)
 *   · 내 기록 = 통계(`/profile/<내 id>`) · 경기 결과(`/games`) · 랭킹(`/ranking`)
 * 주소는 하나도 바뀌지 않았다 — 허브는 메뉴가 묶는 방식일 뿐이다(`groupHubTabs` · `recordHubTabs`).
 *
 * 메뉴에서 물러난 것 — 사용 가이드 · 대진표 만들기 · 내 정보 · 내 라켓 · 주간 리포트 · 테마 · 로그아웃 — 은
 * 헤더의 아바타가 여는 **「내 허브」**(`components/common/profile-hub.tsx`)가 맡는다. 모바일의 쪽지도 거기 있다
 * (안 읽은 쪽지는 아바타의 점). 모바일 서랍(햄버거)은 없다.
 *
 * **가운데 칸은 페이지가 아니라 시트를 연다**(12-15 오너 결정): 테니스공을 누르면 아래에서 시트가 올라와
 * 「현재 진행 중인 매칭 기록」(치는 중일 때만) · 「개인 기록 등록」 · 「매칭 등록」 셋 중 하나를 고른다
 * (`components/common/record-tab.tsx`).
 *
 * 숫자 뱃지는 없다 — 기다릴 차례가 사라졌고, "일어난 일"은 헤더의 종이 맡는다.
 * 라벨을 다른 화면이 인용할 때는 문자열을 다시 적지 않고 `NAV_LABEL`을 읽는다(가이드·빈 상태·페이지 제목).
 */
export const NAV_LABEL = {
    home: '홈',
    /** 화면의 이름(`/matches`의 제목 · 가이드) — 메뉴의 칸은 짧게 `matchesTab` */
    matches: '매칭 리스트',
    /** 하단 탭 · 사이드바의 칸 이름 */
    matchesTab: '매칭',
    record: '게임 기록하기',
    /** 메뉴 목록의 항목은 아니다 — 빈 폼(`RECORD_NEW_PATH`)으로 가는 링크의 말(「이어 적는 자리」 아래 · 기록 시트의 「개인 기록 등록」 옆) */
    newRecord: '새 기록',
    /** 메뉴 목록의 항목은 아니다 — 사이드바 맨 위의 둘째 버튼과 홈 진입 카드의 이름 */
    newMatch: '매칭 만들기',
    games: '경기 결과',
    stats: '통계',
    ranking: '랭킹',
    community: '커뮤니티',
    /** 모임 허브의 탭 — 화면은 `/profile/friends` */
    friends: '친구',
    /** 모임 허브의 탭 — 오픈 스위치가 켜진 배포에서만(`lib/clubs/open.ts`) */
    clubs: '클럽',
    /** 허브 — 클럽 · 친구 · 커뮤니티를 묶는 메뉴의 칸(화면 하나의 이름이 아니다) */
    group: '모임',
    /** 허브 — 통계 · 경기 결과 · 랭킹을 묶는 메뉴의 칸 */
    records: '내 기록',
    /** 사이드바의 다섯째 칸 · 내 허브의 타일 · 화면 제목 */
    messages: '쪽지',
    settings: '내 정보',
    guide: '사용 가이드',
    /** 비회원도 쓰는 공개 도구(`/bracket`) — 사이드바 「도구」 · 내 허브의 타일 · 기록 시트의 줄 */
    bracket: '대진표 만들기',
    /** `/weekly` — 사이드바 「도구」 · 내 허브의 줄 */
    weekly: '주간 리포트',
    /** PC 사이드바의 둘째 묶음 이름(12-26) — 대진표 만들기 · 주간 리포트 · 사용 가이드 */
    tools: '도구',
} as const

/** 로그인 직후·로고·랜딩 리다이렉트의 착지 — 한 곳만 본다 */
export const HOME_PATH = '/home'
export const RECORD_PATH = '/record'
/** 빈 기록 폼으로 가는 문 하나 — 치는 중인 매칭·이어 적기를 건너뛴다(`lib/games/live.ts` `parseRecordMode`) */
export const RECORD_NEW_PATH = '/record?mode=new'
export const MATCH_NEW_PATH = '/matches/new'
export const SETTINGS_PATH = '/profile/settings'
/** 내 통계로 가는 주소 — 통계는 주소에 회원 id가 들어가 로그인 전에는 가리킬 수 없다. 이 주소가 로그인한 사람을 `statsHref(내 id)`로 보낸다(랜딩의 바로가기) */
export const STATS_PATH = '/profile'
export const COMMUNITY_PATH = '/community'
export const MESSAGES_PATH = '/messages'
export const GAMES_PATH = '/games'
export const RANKING_PATH = '/ranking'
export const WEEKLY_PATH = '/weekly'

export type NavItem = {
    href: string
    label: string
    /** 하단 탭은 칸이 좁다 — 긴 라벨 대신 쓸 짧은 이름(360px에서 한 칸 72px: 다섯 자까지 한 줄) */
    tabLabel?: string
    icon: React.ElementType
    /** 이 접두사로 시작하면 활성(없으면 href 완전 일치). 빈 배열 = 어느 화면에서도 켜지지 않는다 */
    prefixes?: string[]
    /**
     * 이 칸의 **뿌리로 치는 주소들**(없으면 `href` 하나) — 허브는 화면 셋이 모두 뿌리다.
     * 허브 탭은 하단 탭처럼 `replace`로 옮기므로, 어느 화면에 서 있든 그 칸을 다시 누르면 스크롤만 올리고 뒤로가기 가드가 선다.
     */
    roots?: string[]
    /** 이 칸은 페이지로 가지 않고 **시트를 연다** — 하단 탭 가운데 하나(`MobileTabBar`) */
    opensSheet?: boolean
    /**
     * **통째로 미리 받아 둔다**(12-23 — 하단 탭의 네 칸이 가는 곳: 홈 · 매칭 리스트 · 모임의 첫 화면 · 내 통계). 셸이 뜨면 뒤에서 받아 두어
     * 누르면 서버를 기다리지 않고 바로 선다. 받아 둔 값이 낡았으면 보인 뒤에 다시 받는다(`lib/navigation/freshness.ts`).
     * 지금 서 있는 뿌리는 받지 않는다(`navPrefetch`) — 이미 보고 있는 화면이다.
     */
    prefetchFull?: boolean
}

export function statsHref(userId: string): string {
    return `/profile/${userId}`
}

/** 허브의 탭 하나 — 제목 자리의 글자 탭(`HubTabs`)과 메뉴의 활성 판정이 같은 목록을 읽는다 */
export type HubTab = { key: string; label: string; href: string }

/** 모임 허브 — 클럽(스위치가 켜진 배포에서만) · 친구 · 커뮤니티. 둘째 인자는 테스트가 두 경우를 모두 보려고 받는다 */
export function groupHubTabs(clubsOpen: boolean = CLUBS_OPEN): HubTab[] {
    return [
        ...(clubsOpen ? [{ key: 'clubs', label: NAV_LABEL.clubs, href: CLUBS_PATH }] : []),
        { key: 'friends', label: NAV_LABEL.friends, href: FRIENDS_PATH },
        { key: 'community', label: NAV_LABEL.community, href: COMMUNITY_PATH },
    ]
}

/** 내 기록 허브 — 통계 · 경기 결과 · 랭킹. 통계는 주소에 내 id가 든다 */
export function recordHubTabs(userId: string): HubTab[] {
    return [
        { key: 'stats', label: NAV_LABEL.stats, href: statsHref(userId) },
        { key: 'games', label: NAV_LABEL.games, href: GAMES_PATH },
        { key: 'ranking', label: NAV_LABEL.ranking, href: RANKING_PATH },
    ]
}

const home: NavItem = { href: HOME_PATH, label: NAV_LABEL.home, icon: Home, prefixes: [HOME_PATH], prefetchFull: true }
const matches: NavItem = { href: '/matches', label: NAV_LABEL.matchesTab, icon: CalendarDays, prefixes: ['/matches'], prefetchFull: true }
/**
 * 가운데 칸 — **시트를 여는 버튼**이라 접두사가 비어 있다(어느 화면에서도 켜지지 않는다).
 * 아이콘은 이 칸만의 테니스공(`TennisBallMark`) — 볼트 원 자체가 공이라 `+`를 얹지 않는다.
 */
const recordAction: NavItem = { href: RECORD_PATH, label: NAV_LABEL.record, tabLabel: '기록', icon: TennisBallMark, opensSheet: true, prefixes: [] }

/**
 * 모임 — 누르면 클럽으로(스위치가 꺼진 배포에서는 커뮤니티로). 허브의 세 화면과 그 하위 화면에서 켜진다.
 * `/profile/friends`는 주소가 `/profile` 아래지만 내 기록이 아니다 — 내 기록 칸의 접두사는 내 통계 주소 하나라 겹치지 않는다.
 */
const group = (clubsOpen: boolean): NavItem => {
    const paths = groupHubTabs(clubsOpen).map((tab) => tab.href)
    return { href: clubsOpen ? CLUBS_PATH : COMMUNITY_PATH, label: NAV_LABEL.group, icon: Users, prefixes: paths, roots: paths, prefetchFull: true }
}

/**
 * 내 기록 — 누르면 내 통계로. **내 것에서만 켜진다**: 접두사가 `/profile/`이 아니라 내 통계 주소라 남의 통계 · 내 정보 · 내 라켓에서는 꺼진다.
 * 주간 리포트(`/weekly`)는 내 통계에서 들어가는 하위 화면이라 **하단 탭에서는** 함께 켠다(뿌리는 아니다).
 * PC 사이드바에는 「주간 리포트」 줄이 따로 있어(`toolNavItems`) 거기서는 켜지 않는다 — 두 줄이 함께 켜지지 않게(`withWeekly`).
 */
const records = (userId: string, withWeekly = true): NavItem => {
    const paths = recordHubTabs(userId).map((tab) => tab.href)
    return { href: statsHref(userId), label: NAV_LABEL.records, icon: BarChart3, prefixes: withWeekly ? [...paths, WEEKLY_PATH] : paths, roots: paths, prefetchFull: true }
}

/** 사이드바의 다섯째 — 모바일에서는 내 허브의 타일이 맡는다(하단 탭에는 없다) */
const messages: NavItem = { href: MESSAGES_PATH, label: NAV_LABEL.messages, icon: Mail, prefixes: [MESSAGES_PATH] }

/** 사이드바 「도구」의 줄 · 내 허브(`ProfileHubBody`)의 줄 */
export const guideNavItem: NavItem = { href: '/guide', label: NAV_LABEL.guide, icon: BookOpen, prefixes: ['/guide'] }
/** 대진표 작성기 — 로그인 없이도 열리는 공개 화면이라 셸 밖(`(legal)` 틀)에 선다. 로그인한 회원이 다시 찾는 길은 사이드바 「도구」 · 내 허브의 타일 · 기록 시트다 */
export const bracketNavItem: NavItem = { href: '/bracket', label: NAV_LABEL.bracket, icon: Table2, prefixes: ['/bracket'] }

/** 주간 리포트 — 한 주의 전적(`/weekly`). 사이드바 「도구」의 줄이다(모바일은 내 허브의 줄 · 내 통계의 버튼) */
export const weeklyNavItem: NavItem = { href: WEEKLY_PATH, label: NAV_LABEL.weekly, icon: CalendarRange, prefixes: [WEEKLY_PATH] }

/**
 * **PC 사이드바의 「도구」 묶음**(12-26 오너 결정 · A안) — 다섯 칸 아래 구분선 밑에 늘 서는 세 줄.
 * 12-25에 내 허브 안으로만 넣었더니 PC · 태블릿에서 찾기 어려웠다. 모바일은 내 허브와 기록 시트가 같은 곳으로 보낸다.
 */
export const toolNavItems: NavItem[] = [bracketNavItem, weeklyNavItem, guideNavItem]

/** 모바일 하단 탭 — 정확히 다섯: 홈 · 매칭 · **기록(가운데 시트)** · 모임 · 내 기록(12-25) */
export function buildTabItems(userId: string, clubsOpen: boolean = CLUBS_OPEN): NavItem[] {
    return [home, matches, recordAction, group(clubsOpen), records(userId)]
}

/** PC 사이드바의 첫 묶음 — 다섯. 기록은 맨 위 버튼이, 내 정보는 헤더의 아바타(내 허브)가 맡아 여기 없다. 그 아래 묶음은 `toolNavItems` */
export function buildSideItems(userId: string, clubsOpen: boolean = CLUBS_OPEN): NavItem[] {
    return [home, matches, group(clubsOpen), records(userId, false), messages]
}

export function isNavItemActive(item: NavItem, pathname: string): boolean {
    if (!item.prefixes) return pathname === item.href
    return item.prefixes.some((p) => pathname === p || pathname.startsWith(p.endsWith('/') ? p : `${p}/`) || pathname === p.replace(/\/$/, ''))
}

/**
 * 탭의 **뿌리**에 서 있는가 — 하단 탭을 다시 눌렀을 때의 갈림길(12-15).
 * 뿌리면 화면을 다시 그리지 않고 스크롤만 맨 위로 올리고, 하위 화면(매칭 상세·커뮤니티 글 등)이면 그 탭이 가는 곳으로 이동한다
 * (`MobileTabBar` — 그 이동은 `replace`라 히스토리를 쌓지 않는다).
 * 허브(모임 · 내 기록)는 **화면 셋이 모두 뿌리다**(`roots`) — 커뮤니티에 서서 「모임」을 다시 누르면 클럽으로 튀지 않고 맨 위로 올라간다.
 * 활성 판정(`isNavItemActive`)과 다르다: 하위 화면에서는 칸이 켜져 있어도 뿌리가 아니다.
 */
export function isNavItemRoot(item: NavItem, pathname: string): boolean {
    /** 가운데 시트 칸은 페이지가 아니다 — 어느 화면에서도 「그 탭의 뿌리」가 없다 */
    if (item.opensSheet) return false
    const trim = (path: string) => path.replace(/\/+$/, '') || '/'
    const here = trim(pathname)
    return [item.href, ...(item.roots ?? [])].some((root) => trim(root) === here)
}

/**
 * 이 메뉴 링크의 `prefetch` 값 — 통째로 받아 둘 칸이고 **지금 그 뿌리에 서 있지 않으면** `true`, 아니면 기본(`undefined` = 로딩 틀까지만).
 * 서 있는 화면까지 받으면 문서를 열 때마다 같은 화면을 한 번 더 그리게 된다.
 */
export function navPrefetch(item: NavItem, pathname: string): true | undefined {
    return item.prefetchFull && !isNavItemRoot(item, pathname) ? true : undefined
}
