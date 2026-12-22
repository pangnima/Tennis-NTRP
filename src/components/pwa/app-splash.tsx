import { SPLASH_ONCE_SCRIPT } from '@/lib/pwa/splash'

/**
 * 브랜드 스플래시 — 루트 레이아웃 HTML의 **맨 앞**에 들어가 첫 그림부터 보이고, **CSS 애니메이션만으로** 걷힌다
 * (`globals.css` `.ntrp-splash` · 규칙과 까닭은 `lib/pwa/splash.ts`). 클라이언트 컴포넌트가 아니다 — 하이드레이션을 기다리지 않고,
 * 스크립트가 실패해도 화면을 붙잡지 않는다(12-23).
 *
 * 앞의 한 줄 스크립트는 이 탭에서 이미 보였으면 `<html data-splash="off">`를 달아 그리지 않게 한다(새로고침 · 문서째 다시 열기).
 * `(main)` 안의 페이지 이동은 루트 레이아웃이 유지되므로 원래 다시 뜨지 않는다.
 */
export function AppSplash() {
    return (
        <>
            <script dangerouslySetInnerHTML={{ __html: SPLASH_ONCE_SCRIPT }} />
            <div className="ntrp-splash" aria-hidden="true">
                <div className="ntrp-splash-inner">
                    <div className="ntrp-splash-icon" />
                    <p className="ntrp-splash-word">
                        NTRP<span className="ntrp-splash-word-accent">.me</span>
                    </p>
                    <div className="ntrp-splash-bar">
                        <span className="ntrp-splash-bar-fill" />
                    </div>
                </div>
            </div>
        </>
    )
}
