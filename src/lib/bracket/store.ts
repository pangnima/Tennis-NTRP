import { parseDraft } from './codec'
import { EMPTY_SETUP, type BracketSetup } from './types'

/**
 * 작성기의 **브라우저 저장소 둘** — 만들던 대진표(로컬 저장)와 주소의 해시(공유 링크). 서버에는 아무것도 가지 않는다.
 * 둘 다 `useSyncExternalStore`가 읽는다: 서버 그림과 첫 그림은 빈 설정 · 빈 해시라 정적 프리렌더와 어긋나지 않고,
 * 붙은 뒤에 이 기기의 값으로 다시 그린다(effect 안에서 state를 맞추지 않는다).
 * `window`는 함수 안에서만 읽는다 — 서버가 이 모듈을 import해도 된다.
 */
const DRAFT_KEY = 'ntrp:bracket:v1'

const draftListeners = new Set<() => void>()
let draft: BracketSetup | null = null
/** 마지막 쓰기가 저장소에 들어갔나 — 막힌 브라우저에서는 메모리의 값이 전부다 */
let persisted = true

function loadDraft(): BracketSetup {
    try {
        return parseDraft(window.localStorage.getItem(DRAFT_KEY)) ?? EMPTY_SETUP
    } catch {
        // 저장소를 못 읽는 브라우저(사생활 보호 모드 · 막힌 쿠키) — 저장 없이 그대로 쓴다
        return EMPTY_SETUP
    }
}

/** 다른 탭이 고쳤다 — 같은 기기의 두 탭이 서로를 덮어쓰지 않게 따라간다 */
function onStorage(event: StorageEvent) {
    if (event.key !== null && event.key !== DRAFT_KEY) return
    draft = loadDraft()
    for (const listener of draftListeners) listener()
}

export function subscribeDraft(listener: () => void): () => void {
    if (draftListeners.size === 0) window.addEventListener('storage', onStorage)
    draftListeners.add(listener)
    return () => {
        draftListeners.delete(listener)
        if (draftListeners.size > 0) return
        window.removeEventListener('storage', onStorage)
        // 보는 화면이 없는 동안에는 다른 탭의 변경을 듣지 못한다 — 쥐고 있던 값을 놓아 돌아올 때 저장소에서 다시 읽는다
        // (놓지 않으면 돌아와 처음 고칠 때 다른 탭이 고친 명단을 옛 값으로 덮는다). 저장이 막힌 브라우저에서는 쥔 값이 전부라 놓지 않는다
        if (persisted) draft = null
    }
}

/** 스냅샷은 같은 참조를 돌려준다(바뀔 때만 새 객체) — 읽을 때마다 새로 만들면 끝없이 다시 그린다 */
export function getDraft(): BracketSetup {
    draft ??= loadDraft()
    return draft
}
export const getServerDraft = (): BracketSetup => EMPTY_SETUP

/** 고친다 — **함수형 갱신**(한 손짓에 두 번 고쳐도 앞의 것을 덮지 않는다). 저장에 실패해도 화면은 그대로 동작한다 */
export function setDraft(update: (prev: BracketSetup) => BracketSetup): void {
    const next = update(getDraft())
    if (next === draft) return
    draft = next
    try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(next))
        persisted = true
    } catch {
        persisted = false
        // 용량 초과 · 막힌 저장소 — 이번 방문 동안만 남는다
    }
    for (const listener of draftListeners) listener()
}

const hashListeners = new Set<() => void>()

export function subscribeHash(listener: () => void): () => void {
    hashListeners.add(listener)
    window.addEventListener('hashchange', listener)
    return () => {
        hashListeners.delete(listener)
        window.removeEventListener('hashchange', listener)
    }
}
export const getHash = (): string => window.location.hash
export const getServerHash = (): string => ''

/** 공유 링크에서 벗어난다 — 해시를 걷는다. `replaceState`는 `hashchange`를 내지 않아 손으로 알린다 */
export function clearHash(): void {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    for (const listener of hashListeners) listener()
}

/** 지금 대진표의 링크 — 해시는 서버로 가지 않는다 */
export const shareUrl = (code: string): string => `${window.location.origin}/bracket#${code}`
