/**
 * PWA 브랜드 스플래시의 순수 규칙 — 첫 문서 로드와 백그라운드 복귀에 언제·얼마나 보여 줄 것인가.
 *
 * - **첫 진입**: 루트 레이아웃 HTML에 이미 그려진 스플래시를 하이드레이션 뒤 페이드아웃한다.
 *   SSR HTML이 보이기 시작한 시간(`performance.now()` = 문서 시작 기준)을 빼서 최소 노출 시간만 채운다.
 * - **백그라운드 복귀**: 홈 화면 앱(standalone)이나 손가락 기기(모바일)가 `HIDDEN_MS` 이상 숨었다가
 *   돌아오면 OS가 탭을 깨우는 찰나의 까만 공백을 짧은 브랜드 전환으로 덮는다. PC 브라우저 탭 전환에는 뜨지 않는다.
 */
export const INITIAL_SPLASH_MIN_MS = 320
export const SPLASH_FADE_MS = 320
export const RETURN_SPLASH_HOLD_MS = 140
/** 백그라운드에 이만큼(20초) 이상 있다 돌아오면 다시 보여 준다 — 15~30초 사이 */
export const RETURN_SPLASH_HIDDEN_MS = 20_000

export type SplashEnvironment = {
    /** 홈 화면에 추가한 앱으로 열려 있는가(`display-mode: standalone` · iOS `navigator.standalone`) */
    standalone: boolean
    /** 손가락으로 누르는 기기인가(`pointer: coarse`) */
    touch: boolean
}

/** 백그라운드 복귀 스플래시를 쓰는 기기인가 — PWA(standalone) 또는 모바일 */
export function isSplashDevice(env: SplashEnvironment): boolean {
    return env.standalone || env.touch
}

/** 이만큼 오래 백그라운드에 있다 돌아오면 짧은 브랜드 스플래시를 다시 보여 준다 */
export function shouldShowReturnSplash(hiddenMs: number, env: SplashEnvironment): boolean {
    return hiddenMs >= RETURN_SPLASH_HIDDEN_MS && isSplashDevice(env)
}

/** 첫 진입 스플래시가 페이드아웃을 시작하기까지 기다릴 시간 — 최소 노출 시간을 채운다 */
export function initialSplashWaitMs(elapsedMs: number): number {
    return Math.max(0, INITIAL_SPLASH_MIN_MS - Math.max(0, elapsedMs))
}

/** 백그라운드 체류 시간 — 기기 시계가 뒤로 가도 음수가 되지 않는다 */
export function hiddenDurationMs(hiddenAt: number, now: number): number {
    return Math.max(0, now - hiddenAt)
}
