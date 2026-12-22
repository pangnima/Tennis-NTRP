/**
 * PWA 브랜드 스플래시의 규칙 — **앱을 새로 열 때 한 번, 스크립트 없이 걷힌다**(12-23 오너 결정).
 *
 * 12-18의 첫 판은 하이드레이션이 끝난 뒤 자바스크립트가 걷었다. 그래서 ① 본문이 이미 와 있어도 스크립트가 다 실릴 때까지
 * 화면 전체를 가렸고(쉬었다 연 앱에서 가장 길다) ② 스크립트가 한 조각이라도 실패하면 영영 가려졌으며 ③ 20초 넘게 숨었다
 * 돌아올 때마다 0.5초를 다시 가렸다. 지금은:
 *
 * - **걷는 것은 CSS 애니메이션**(`globals.css` `.ntrp-splash` — 아래 두 시간의 거울)이다. `SPLASH_HOLD_MS` 동안 보이고
 *   `SPLASH_FADE_MS` 동안 흐려진 뒤 `visibility: hidden`으로 끝난다 — 자바스크립트와 무관하다.
 * - **한 번만**: 문서 맨 앞의 한 줄 스크립트(`SPLASH_ONCE_SCRIPT`)가 이 탭(sessionStorage)에서 이미 보였으면 `<html data-splash="off">`를 달아
 *   아예 그리지 않는다 — 새로고침 · 멈춘 이동의 탈출구(문서째 다시 열기) · 소셜 로그인 뒤 착지 · 안드로이드가 버린 탭을 다시 받을 때.
 *   앱을 닫았다 열면 새 탭이라 다시 한 번 보인다.
 * - **백그라운드 복귀 스플래시는 없다** — 보던 화면이 바로 보인다.
 */
export const SPLASH_HOLD_MS = 320
export const SPLASH_FADE_MS = 320
/** 첫 그림부터 걷히기까지 */
export const SPLASH_TOTAL_MS = SPLASH_HOLD_MS + SPLASH_FADE_MS

/** 이 탭에서 스플래시를 이미 보였다는 표시(sessionStorage) */
export const SPLASH_SEEN_KEY = 'ntrp-splash-seen'

/**
 * 스플래시 마크업 바로 앞에 **인라인으로** 들어가는 한 줄 — 번들을 기다리지 않고 첫 그림 전에 돈다.
 * 저장소를 못 쓰는 브라우저(차단·사생활 보호)면 아무것도 하지 않는다 = 스플래시가 보이고 CSS가 걷는다.
 */
export const SPLASH_ONCE_SCRIPT =
    `(function(){try{var s=sessionStorage;if(s.getItem('${SPLASH_SEEN_KEY}')){document.documentElement.setAttribute('data-splash','off')}else{s.setItem('${SPLASH_SEEN_KEY}','1')}}catch(e){}})()`
