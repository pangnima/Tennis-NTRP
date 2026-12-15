/**
 * 기기의 모양을 읽는 도우미 — **클라이언트 컴포넌트만** 부른다(window·navigator·matchMedia를 읽는다).
 * 값은 `useSyncExternalStore`의 스냅샷으로 쓰려고 원시값(bool)만 돌려준다.
 *
 * `standalone` = 홈 화면에 추가한 앱으로 열려 있는가(주소창 없는 전체 화면). 안드로이드는
 * `display-mode: standalone`, iOS 사파리는 `navigator.standalone`을 준다. 앱을 연 채로 설치·삭제하는 일은 드물지만
 * `change`를 들어 두면 두 경우 모두 다시 그린다.
 */
export function standaloneNow(): boolean {
    const nav = navigator as Navigator & { standalone?: boolean }
    return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

export function subscribeStandalone(listener: () => void): () => void {
    const query = window.matchMedia('(display-mode: standalone)')
    query.addEventListener('change', listener)
    return () => query.removeEventListener('change', listener)
}

/** 손가락으로 누르는 기기인가 — 홈 안내 카드가 PC(마우스)에 뜨지 않게 하는 조건 하나 */
export function touchNow(): boolean {
    return window.matchMedia('(pointer: coarse)').matches
}

export function subscribeTouch(listener: () => void): () => void {
    const query = window.matchMedia('(pointer: coarse)')
    query.addEventListener('change', listener)
    return () => query.removeEventListener('change', listener)
}
