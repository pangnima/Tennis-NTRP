import { BarChart3, BookOpen, CalendarDays, ClipboardList, Contact, Home, MessagesSquare, Table2, Trophy, Users } from 'lucide-react'

import { TennisBallMark } from '@/components/common/tennis-ball-mark'
import { CLUBS_PATH } from '@/lib/clubs/club'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { FRIENDS_PATH } from '@/lib/friends/friend'

/**
 * 메뉴의 단일 출처(Week 72 재구축).
 *
 * 모바일은 하단 탭 다섯(**홈 · 매칭리스트 · 기록(가운데 — 테니스공을 얹은 솟은 원) · 커뮤니티 · 통계**, 12-15),
 * PC 사이드바는 **1뎁스 목록**이다: 홈 · 매칭 리스트 · 경기 결과 · 통계 · 랭킹 · 커뮤니티 · 친구(+ 구분선 아래 보조 메뉴 둘: 사용 가이드 · 대진표 만들기).
 * 묶음 제목은 두지 않는다 — 항목이 일곱이라 갈래를 나누면 오히려 읽을 것이 는다(이름이 갈래를 말하게 한다: 「매칭 리스트」「경기 결과」).
 * **친구**(12-25, 0157)는 커뮤니티 아래 일곱째다 — 그 전에는 메뉴가 없어 내 정보의 카드로만 들어갔다. 하단 탭 다섯은 그대로다.
 * **클럽**(P8, 12-24)은 오픈 스위치가 켜진 배포에서만 맨 끝(친구 아래)에 선다(`lib/clubs/open.ts`) — 하단 탭 다섯은 그대로다.
 *
 * **가운데 칸은 페이지가 아니라 시트를 연다**(12-15 오너 결정): 테니스공을 누르면 아래에서 시트가 올라와
 * 「현재 진행 중인 매칭 기록」(치는 중일 때만) · 「개인 기록 등록」 · 「매칭 등록」 셋 중 하나를 고른다
 * (`components/common/record-tab.tsx`). 그 전에는 가운데 `+`가 곧장 빈 폼(`RECORD_NEW_PATH`)으로 갔고 넷째가 「기록」이었다.
 *
 * 「내 정보」는 메뉴 목록에 없다 — 헤더의 아바타가 맡는다(PC·모바일 모두, 12-14 — 그 전에는 모바일 하단 탭이 맡았다).
 * 숫자 뱃지는 없다 — 기다릴 차례가 사라졌고, "일어난 일"은 헤더의 종이 맡는다.
 *
 * 라벨을 다른 화면이 인용할 때는 문자열을 다시 적지 않고 `NAV_LABEL`을 읽는다(가이드·빈 상태·페이지 제목).
 */
export const NAV_LABEL = {
    home: '홈',
    matches: '매칭 리스트',
    record: '게임 기록하기',
    /** 메뉴 목록의 항목은 아니다 — 빈 폼(`RECORD_NEW_PATH`)으로 가는 링크의 말(「이어 적는 자리」 아래 · 기록 시트의 「개인 기록 등록」 옆) */
    newRecord: '새 기록',
    /** 메뉴 목록의 항목은 아니다 — 사이드바·서랍 맨 위의 둘째 버튼과 홈 진입 카드의 이름 */
    newMatch: '매칭 만들기',
    games: '경기 결과',
    stats: '통계',
    ranking: '랭킹',
    community: '커뮤니티',
    /** 사이드바 · 서랍에만 선다(하단 탭에는 없다) — 화면은 `/profile/friends`(12-25) */
    friends: '친구',
    /** 사이드바 · 서랍에만 선다(하단 탭에는 없다) — 오픈 스위치가 켜진 배포에서만(`lib/clubs/open.ts`) */
    clubs: '클럽',
    /** 메뉴 목록의 항목은 아니다 — 헤더의 종 옆 아이콘과 화면 제목 */
    messages: '쪽지',
    settings: '내 정보',
    guide: '사용 가이드',
    /** 비회원도 쓰는 공개 도구(`/bracket`) — 사이드바 · 서랍의 구분선 아래 보조 메뉴(하단 탭에는 없다) */
    bracket: '대진표 만들기',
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

export type NavItem = {
    href: string
    label: string
    /** 하단 탭은 칸이 좁다 — 긴 라벨 대신 쓸 짧은 이름(360px에서 한 칸 72px: 다섯 자까지 한 줄) */
    tabLabel?: string
    icon: React.ElementType
    /** 이 접두사로 시작하면 활성(없으면 href 완전 일치). 빈 배열 = 어느 화면에서도 켜지지 않는다 */
    prefixes?: string[]
    /** 접두사에 걸려도 활성에서 빼는 경로 — /profile/settings는 통계가 아니다 */
    exclude?: string[]
    /** 이 칸은 페이지로 가지 않고 **시트를 연다** — 하단 탭 가운데 하나(`MobileTabBar`) */
    opensSheet?: boolean
    /**
     * **통째로 미리 받아 둔다**(12-23 — 하단 탭의 뿌리 넷: 홈 · 매칭 리스트 · 커뮤니티 · 내 통계). 셸이 뜨면 뒤에서 받아 두어
     * 누르면 서버를 기다리지 않고 바로 선다. 받아 둔 값이 낡았으면 보인 뒤에 다시 받는다(`lib/navigation/freshness.ts`).
     * 지금 서 있는 뿌리는 받지 않는다(`navPrefetch`) — 이미 보고 있는 화면이다.
     */
    prefetchFull?: boolean
}

export function statsHref(userId: string): string {
    return `/profile/${userId}`
}

const home: NavItem = { href: HOME_PATH, label: NAV_LABEL.home, icon: Home, prefixes: [HOME_PATH], prefetchFull: true }
const matches: NavItem = { href: '/matches', label: NAV_LABEL.matches, tabLabel: '매칭리스트', icon: CalendarDays, prefixes: ['/matches'], prefetchFull: true }
/**
 * 가운데 칸 — **시트를 여는 버튼**이라 접두사가 비어 있다(어느 화면에서도 켜지지 않는다).
 * 아이콘은 이 칸만의 테니스공(`TennisBallMark`) — 노란 원 자체가 공이라 `+`를 얹지 않는다.
 */
const recordAction: NavItem = { href: RECORD_PATH, label: NAV_LABEL.record, tabLabel: '기록', icon: TennisBallMark, opensSheet: true, prefixes: [] }
const games: NavItem = { href: '/games', label: NAV_LABEL.games, icon: ClipboardList, prefixes: ['/games'] }
const ranking: NavItem = { href: '/ranking', label: NAV_LABEL.ranking, icon: Trophy, prefixes: ['/ranking'] }
const community: NavItem = { href: COMMUNITY_PATH, label: NAV_LABEL.community, icon: MessagesSquare, prefixes: [COMMUNITY_PATH], prefetchFull: true }
/** 주소는 `/profile` 아래지만 통계가 아니다 — 통계 칸의 `exclude`가 이 경로를 뺀다(두 칸이 함께 켜지지 않게) */
const friends: NavItem = { href: FRIENDS_PATH, label: NAV_LABEL.friends, icon: Contact, prefixes: [FRIENDS_PATH] }
const clubs: NavItem = { href: CLUBS_PATH, label: NAV_LABEL.clubs, icon: Users, prefixes: [CLUBS_PATH] }
const stats = (userId: string): NavItem =>
    ({ href: statsHref(userId), label: NAV_LABEL.stats, icon: BarChart3, prefixes: ['/profile/'], exclude: [SETTINGS_PATH, FRIENDS_PATH], prefetchFull: true })

export const guideNavItem: NavItem = { href: '/guide', label: NAV_LABEL.guide, icon: BookOpen, prefixes: ['/guide'] }
/** 대진표 작성기 — 로그인 없이도 열리는 공개 화면이라 셸 밖(`(legal)` 틀)에 선다. 로그인한 회원이 다시 찾는 길이 이 메뉴다(12-24) */
export const bracketNavItem: NavItem = { href: '/bracket', label: NAV_LABEL.bracket, icon: Table2, prefixes: ['/bracket'] }
/** 구분선 아래의 **보조 메뉴** — 사이드바 · 서랍이 같은 목록을 그린다. 하단 탭 다섯은 그대로다 */
export const utilityNavItems: readonly NavItem[] = [guideNavItem, bracketNavItem]

/** 모바일 하단 탭 — 정확히 다섯: 홈 · 매칭리스트 · **기록(가운데 시트)** · 커뮤니티 · 통계(12-15) */
export function buildTabItems(userId: string): NavItem[] {
    return [home, matches, recordAction, community, stats(userId)]
}

/**
 * PC 사이드바·모바일 서랍 — 1뎁스. 기록은 맨 위 CTA가, 내 정보는 헤더의 아바타가 맡아 여기 없다.
 * 친구는 커뮤니티 아래, 클럽은 오픈 스위치가 켜졌을 때만 맨 끝에 선다(둘째 인자는 테스트가 두 경우를 모두 보려고 받는다).
 */
export function buildSideItems(userId: string, clubsOpen: boolean = CLUBS_OPEN): NavItem[] {
    return [home, matches, games, stats(userId), ranking, community, friends, ...(clubsOpen ? [clubs] : [])]
}

export function isNavItemActive(item: NavItem, pathname: string): boolean {
    if (item.exclude?.some((p) => pathname.startsWith(p))) return false
    if (!item.prefixes) return pathname === item.href
    return item.prefixes.some((p) => pathname === p || pathname.startsWith(p.endsWith('/') ? p : `${p}/`) || pathname === p.replace(/\/$/, ''))
}

/**
 * 탭의 **뿌리**에 서 있는가 — 하단 탭을 다시 눌렀을 때의 갈림길(12-15).
 * 뿌리면 화면을 다시 그리지 않고 스크롤만 맨 위로 올리고, 하위 화면(매칭 상세·커뮤니티 글 등)이면 그 탭의 뿌리로 이동한다
 * (`MobileTabBar` — 그 이동은 `replace`라 히스토리를 쌓지 않는다).
 * 활성 판정(`isNavItemActive`)과 다르다: 통계 탭은 남의 통계(`/profile/<남의 id>`)에서도 켜지지만, 뿌리는 내 통계 하나다.
 */
export function isNavItemRoot(item: NavItem, pathname: string): boolean {
    /** 가운데 시트 칸은 페이지가 아니다 — 어느 화면에서도 「그 탭의 뿌리」가 없다 */
    if (item.opensSheet) return false
    const trim = (path: string) => path.replace(/\/+$/, '') || '/'
    return trim(pathname) === trim(item.href)
}

/**
 * 이 메뉴 링크의 `prefetch` 값 — 통째로 받아 둘 칸이고 **지금 그 뿌리에 서 있지 않으면** `true`, 아니면 기본(`undefined` = 로딩 틀까지만).
 * 서 있는 화면까지 받으면 문서를 열 때마다 같은 화면을 한 번 더 그리게 된다.
 */
export function navPrefetch(item: NavItem, pathname: string): true | undefined {
    return item.prefetchFull && !isNavItemRoot(item, pathname) ? true : undefined
}
