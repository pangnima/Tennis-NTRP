import { BarChart3, BookOpen, CalendarDays, ClipboardList, Home, MessagesSquare, PencilLine, Plus, Trophy } from 'lucide-react'

/**
 * 메뉴의 단일 출처(Week 72 재구축).
 *
 * 모바일은 하단 탭 다섯(홈 · 매칭 · 새 기록(가운데 — 글자 없는 솟은 원 +) · 기록 · 통계, 12-14), PC 사이드바는 **1뎁스 목록**이다:
 * 홈 · 매칭 리스트 · 경기 결과 · 통계 · 랭킹 · 커뮤니티(+ 구분선 아래 사용 가이드). 묶음 제목은 두지 않는다 —
 * 항목이 다섯이라 갈래를 나누면 오히려 읽을 것이 는다(이름이 갈래를 말하게 한다: 「매칭 리스트」「경기 결과」).
 *
 * **기록의 두 탭**(12-14 오너 결정): 넷째 「기록」 = 「게임 기록하기」(`/record` — 치는 중이면 그 매칭·그 자리로 바로, `lib/games/live.ts`),
 * 가운데 `+` = 「새 기록」(`RECORD_NEW_PATH` — 언제나 빈 폼). 치는 중이 아니면 둘은 같은 빈 폼을 연다.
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
    /** 메뉴 목록의 항목은 아니다 — 하단 탭 가운데 `+`의 이름(글자 없이 `aria-label`로만)과 빈 폼으로 가는 링크의 말 */
    newRecord: '새 기록',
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
const record: NavItem = { href: RECORD_PATH, label: NAV_LABEL.record, tabLabel: '기록', icon: PencilLine, prefixes: [RECORD_PATH] }
/** 가운데 `+` — 접두사가 없어 어느 화면에서도 켜지지 않는다(빈 폼 화면에서는 「기록」 탭이 켜진다) */
const newRecord: NavItem = { href: RECORD_NEW_PATH, label: NAV_LABEL.newRecord, icon: Plus }
const games: NavItem = { href: '/games', label: NAV_LABEL.games, icon: ClipboardList, prefixes: ['/games'] }
const ranking: NavItem = { href: '/ranking', label: NAV_LABEL.ranking, icon: Trophy, prefixes: ['/ranking'] }
const community: NavItem = { href: COMMUNITY_PATH, label: NAV_LABEL.community, icon: MessagesSquare, prefixes: [COMMUNITY_PATH] }
const stats = (userId: string): NavItem =>
    ({ href: statsHref(userId), label: NAV_LABEL.stats, icon: BarChart3, prefixes: ['/profile/'], exclude: [SETTINGS_PATH] })

export const guideNavItem: NavItem = { href: '/guide', label: NAV_LABEL.guide, icon: BookOpen, prefixes: ['/guide'] }

/** 모바일 하단 탭 — 정확히 다섯, 가운데가 새 기록(+) · 넷째가 기록 */
export function buildTabItems(userId: string): NavItem[] {
    return [home, matches, newRecord, record, stats(userId)]
}

/** PC 사이드바·모바일 서랍 — 1뎁스. 기록은 맨 위 CTA가, 내 정보는 헤더의 아바타가 맡아 여기 없다 */
export function buildSideItems(userId: string): NavItem[] {
    return [home, matches, games, stats(userId), ranking, community]
}

export function isNavItemActive(item: NavItem, pathname: string): boolean {
    if (item.exclude?.some((p) => pathname.startsWith(p))) return false
    if (!item.prefixes) return pathname === item.href
    return item.prefixes.some((p) => pathname === p || pathname.startsWith(p.endsWith('/') ? p : `${p}/`) || pathname === p.replace(/\/$/, ''))
}
