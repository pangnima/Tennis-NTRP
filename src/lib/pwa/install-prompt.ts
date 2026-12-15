/**
 * 「앱 설치」 버튼의 재료 — 크롬·엣지·삼성 인터넷이 「이 사이트는 설치할 수 있다」고 알리는 `beforeinstallprompt`를 붙잡아 둔다.
 * 클라이언트 전용. **모듈을 불러오는 순간 듣기 시작한다** — 루트 레이아웃의 `ServiceWorkerRegister`가 import해,
 * 하이드레이션 무렵에 온 이벤트도 놓치지 않는다(버튼이 그려지기를 기다리면 이미 지나가 있다).
 *
 * `preventDefault()`는 하지 않는다 — 크롬이 처음 접속에 띄우는 설치 안내(미니 인포바)는 그대로 두고, 그 안내를 닫은 뒤에도
 * 우리 버튼으로 다시 열 수 있게 한다(스펙과 크롬 모두 `prompt()` 전에 막기를 요구하지 않는다).
 * 사파리(아이폰)·파이어폭스에는 이 이벤트가 없다 — 아이폰은 「공유 → 홈 화면에 추가」 안내 문장이 맡는다.
 */
type InstallOutcome = 'accepted' | 'dismissed'
type BeforeInstallPromptEvent = Event & {
    prompt: () => Promise<unknown>
    userChoice: Promise<{ outcome: InstallOutcome; platform: string }>
}

let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()

function emit(): void {
    for (const listener of listeners) listener()
}

if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (event) => {
        deferred = event as BeforeInstallPromptEvent
        emit()
    })
    window.addEventListener('appinstalled', () => {
        deferred = null
        emit()
    })
}

/** `useSyncExternalStore`의 구독 */
export function subscribeInstallPrompt(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

/** 지금 설치 창을 열 수 있는가 — 이미 설치했거나 브라우저가 지원하지 않으면 false */
export function canInstallNow(): boolean {
    return deferred !== null
}

/**
 * 설치 창을 연다(누른 버튼에서만 — 브라우저가 사용자 동작을 요구한다). 한 이벤트는 한 번만 쓸 수 있어 쓰고 나면 비운다 —
 * 닫았으면 브라우저가 다음 화면 이동 뒤 이벤트를 다시 보낼 때 버튼이 돌아온다.
 */
export async function promptInstall(): Promise<InstallOutcome | 'unavailable'> {
    const event = deferred
    if (!event) return 'unavailable'
    deferred = null
    emit()
    await event.prompt()
    const { outcome } = await event.userChoice
    return outcome
}
