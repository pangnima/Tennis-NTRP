import { buildTabItems, isNavItemRoot } from '@/lib/nav-items'

/**
 * 모바일 메인 탭 뿌리에서의 **뒤로가기 두 번 종료 가드**(12-15) — 판정만 담는 순수 모듈.
 * 화면에 붙이는 것은 `components/common/exit-back-guard.tsx`(히스토리·popstate)가 맡는다.
 *
 * 왜 필요한가: 홈 화면에 추가한 앱(PWA)은 뒤로가기 한 번에 그냥 닫힌다. 탭으로 옮겨 다니는 앱이라
 * 뒤로가기의 자리가 얕아(탭은 `replace` — `MobileTabBar`) 손가락이 미끄러지면 앱이 사라진다.
 * 그래서 **탭의 뿌리**(`isNavItemRoot` — 홈 · 매칭 리스트 · 모임의 세 화면 · 내 기록의 세 화면)에서만 뒤로가기 한 번을
 * 앱 안에서 흡수하고 「한 번 더 누르면 종료됩니다」로 알린 뒤, 2초 안의 두 번째 뒤로가기로 내보낸다.
 *
 * 상세 화면(`/matches/[id]` · `/community/[id]` · `/record` 등)은 뿌리가 아니다 — 거기서는 한 번에 돌아간다.
 * PC(넓은 화면의 브라우저)에서는 개입하지 않는다: 주소창의 뒤로가기는 앱이 아니라 브라우저의 것이다
 * (`md` 미만 뷰포트 또는 홈 화면 앱에서만 — `isGuardDevice`).
 */

/** 두 번째 뒤로가기를 기다리는 시간(ms) — 토스트가 떠 있는 동안과 같다 */
export const EXIT_ARM_MS = 2000

/** 토스트 문구 — 한 줄, 마침표 없음(docs/design-system.md §8) */
export const EXIT_HINT = '한 번 더 누르면 종료됩니다'

/**
 * 가드 히스토리 엔트리의 표식. 이 표식이 붙은 칸이 하나 있으면, 뒤로가기 한 번은 **같은 주소로** 되돌아온다
 * (앱이 닫히지 않는다). Next.js는 앱이 만든 히스토리 칸에 `__NA`·라우터 트리를 넣어 두므로, 우리 칸은
 * 그 상태를 그대로 복사해 표식만 더한다 — 빼고 넣으면 Next가 그 칸을 모르는 자리로 보고 새로고침한다.
 */
export const EXIT_GUARD_KEY = '__ntrpExitGuard'

/** 화면이 좁은가(`md` 미만)·홈 화면 앱으로 열려 있는가 — 둘 중 하나면 손가락으로 쓰는 앱이다 */
export type ExitEnvironment = { narrow: boolean; standalone: boolean }

export function isGuardDevice(env: ExitEnvironment): boolean {
    return env.narrow || env.standalone
}

/**
 * 지금 주소가 **하단 탭의 뿌리**인가 — 홈 · 매칭 리스트 + 허브의 화면들(클럽 · 친구 · 커뮤니티 / 내 통계 · 경기 결과 · 랭킹).
 * 허브 탭은 `replace`로 옮겨 히스토리를 쌓지 않으므로 형제 화면 모두가 뿌리다(12-25). 남의 통계 · 내 정보는 아니다.
 */
export function isTabRootPath(pathname: string, userId: string): boolean {
    return buildTabItems(userId).some((item) => isNavItemRoot(item, pathname))
}

/** 이 히스토리 칸이 우리가 얹은 가드 칸인가 */
export function hasExitGuard(state: unknown): boolean {
    return typeof state === 'object' && state !== null && (state as Record<string, unknown>)[EXIT_GUARD_KEY] === true
}

/** 지금 히스토리 칸의 상태에 표식을 더한 새 상태 — 원래 상태(Next의 `__NA`·라우터 트리·다른 앱 상태)는 그대로 둔다 */
export function withExitGuard(state: unknown): Record<string, unknown> {
    const base = typeof state === 'object' && state !== null ? (state as Record<string, unknown>) : {}
    return { ...base, [EXIT_GUARD_KEY]: true }
}

/**
 * 뒤로가기가 왔을 때 무엇을 하는가.
 *
 * | 답 | 언제 | 하는 일 |
 * |---|---|---|
 * | `ignore` | 손가락 기기가 아니거나, 탭의 뿌리가 아니거나, 이미 떠나는 중 | 아무것도 하지 않는다(브라우저가 알아서 간다) |
 * | `close-sheet` | 셸의 시트(기록 시트 · 내 허브)가 열려 있다 | 시트를 먼저 닫는다 — 화면은 그대로, 토스트도 없다 |
 * | `arm` | 처음 누른 뒤로가기 | 가드를 다시 세우고 토스트를 2초 띄운다 |
 * | `leave` | `armedAt`으로부터 2초 안의 두 번째 | 가드를 세우지 않고 실제로 나간다 |
 */
export type ExitAction = 'ignore' | 'close-sheet' | 'arm' | 'leave'

export function nextExitAction(input: {
    /** 손가락 기기(좁은 화면 또는 홈 화면 앱)인가 */
    device: boolean
    /** 지금 화면이 하단 탭의 뿌리인가 */
    tabRoot: boolean
    /** 셸의 시트(기록 시트 · 내 허브)가 열려 있는가 */
    sheetOpen: boolean
    /** 토스트를 띄운 시각(0 = 아직 아니다) */
    armedAt: number
    now: number
}): ExitAction {
    if (!input.device) return 'ignore'
    if (input.sheetOpen) return 'close-sheet'
    if (!input.tabRoot) return 'ignore'
    if (input.armedAt > 0 && input.now - input.armedAt < EXIT_ARM_MS) return 'leave'
    return 'arm'
}
