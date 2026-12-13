import { BarChart3, BookOpen, CalendarDays, ClipboardList, Home, MessagesSquare, PlusCircle, Trophy, UserRound } from 'lucide-react'

/**
 * 메뉴의 단일 출처(Week 72 재구축).
 *
 * 모바일은 하단 탭 다섯(홈 · 매칭 · 게임 기록하기(가운데 — 글자 없는 솟은 원) · 통계 · 내 정보), PC 사이드바는 **1뎁스 목록**이다:
 * 홈 · 매칭 리스트 · 경기 결과 · 통계 · 랭킹 · 커뮤니티(+ 구분선 아래 사용 가이드). 묶음 제목은 두지 않는다 —
 * 항목이 다섯이라 갈래를 나누면 오히려 읽을 것이 는다(이름이 갈래를 말하게 한다: 「매칭 리스트」「경기 결과」).
 *
 * 「내 정보」는 PC 사이드바에 없다(헤더의 아바타가 같은 곳으로 간다). 모바일은 헤더에 아바타가 없어 하단 탭이 맡는다.
 * 숫자 뱃지는 없다 — 기다릴 차례가 사라졌고, "일어난 일"은 헤더의 종이 맡는다.
 *
 * 라벨을 다른 화면이 인용할 때는 문자열을 다시 적지 않고 `NAV_LABEL`을 읽는다(가이드·빈 상태·페이지 제목).
 */
export const NAV_LABEL = {
    home: '홈',
    matches: '매칭 리스트',
    record: '게임 기록하기',
    /** 메뉴 목록의 항목은 아니다 — 사이드바·서랍 맨 위의 둘째 버튼과 홈 진입 카드의 이름 */
    newMatch: '매칭 만들기',
    games: '경기 결과',
    stats: '통계',
    ranking: '랭킹',
    community: '커뮤니티',
    /** 메뉴 목록의 항목은 아니다 — 헤더의 종 옆 아이콘과 화면 제목 */
    messages: '쪽지',
    settings: '내 정보',
    guide: '사용 가이드',
} as const

/** 로그인 직후·로고·랜딩 리다이렉트의 착지 — 한 곳만 본다 */
export const HOME_PATH = '/home'
export const RECORD_PATH = '/record'
export const MATCH_NEW_PATH = '/matches/new'
export const SETTINGS_PATH = '/profile/settings'
/** 내 통계로 가는 주소 — 통계는 주소에 회원 id가 들어가 로그인 전에는 가리킬 수 없다. 이 주소가 로그인한 사람을 `statsHref(내 id)`로 보낸다(랜딩의 바로가기) */
export const STATS_PATH = '/profile'
export const COMMUNITY_PATH = '/community'
export const MESSAGES_PATH = '/messages'

export type NavItem = {
    href: string
    label: string
    /** 하단 탭은 칸이 좁다 — 긴 라벨 대신 쓸 짧은 이름 */
    tabLabel?: string
    icon: React.ElementType
    /** 이 접두사로 시작하면 활성(없으면 href 완전 일치) */
    prefixes?: string[]
    /** 접두사에 걸려도 활성에서 빼는 경로 — /profile/settings는 통계가 아니다 */
    exclude?: string[]
}

export function statsHref(userId: string): string {
    return `/profile/${userId}`
}

const home: NavItem = { href: HOME_PATH, label: NAV_LABEL.home, icon: Home, prefixes: [HOME_PATH] }
const matches: NavItem = { href: '/matches', label: NAV_LABEL.matches, tabLabel: '매칭', icon: CalendarDays, prefixes: ['/matches'] }
const record: NavItem = { href: RECORD_PATH, label: NAV_LABEL.record, icon: PlusCircle, prefixes: [RECORD_PATH] }
const games: NavItem = { href: '/games', label: NAV_LABEL.games, icon: ClipboardList, prefixes: ['/games'] }
const ranking: NavItem = { href: '/ranking', label: NAV_LABEL.ranking, icon: Trophy, prefixes: ['/ranking'] }
const community: NavItem = { href: COMMUNITY_PATH, label: NAV_LABEL.community, icon: MessagesSquare, prefixes: [COMMUNITY_PATH] }
const settings: NavItem = { href: SETTINGS_PATH, label: NAV_LABEL.settings, icon: UserRound }
const stats = (userId: string): NavItem =>
    ({ href: statsHref(userId), label: NAV_LABEL.stats, icon: BarChart3, prefixes: ['/profile/'], exclude: [SETTINGS_PATH] })

export const guideNavItem: NavItem = { href: '/guide', label: NAV_LABEL.guide, icon: BookOpen, prefixes: ['/guide'] }

/** 모바일 하단 탭 — 정확히 다섯, 가운데가 기록 */
export function buildTabItems(userId: string): NavItem[] {
    return [home, matches, record, stats(userId), settings]
}

/** PC 사이드바·모바일 서랍 — 1뎁스. 기록은 맨 위 CTA가, 내 정보는 헤더·하단 탭이 맡아 여기 없다 */
export function buildSideItems(userId: string): NavItem[] {
    return [home, matches, games, stats(userId), ranking, community]
}

export function isNavItemActive(item: NavItem, pathname: string): boolean {
    if (item.exclude?.some((p) => pathname.startsWith(p))) return false
    if (!item.prefixes) return pathname === item.href
    return item.prefixes.some((p) => pathname === p || pathname.startsWith(p.endsWith('/') ? p : `${p}/`) || pathname === p.replace(/\/$/, ''))
}
