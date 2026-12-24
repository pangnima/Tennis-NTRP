import { packHandoff, readHandoff, type Handoff } from './handoff'
import type { BracketResult, BracketSetup } from './types'

/**
 * 건네는 꾸러미의 **브라우저 저장소** — 작성기가 넣고(`saveHandoff`) 매칭 만들기가 꺼낸다(`getHandoff`). 서버에는 가지 않는다.
 *
 * 로컬 저장을 쓴다(초안 `ntrp:bracket:v1`과 같은 곳): 가입을 새 탭에서 해도, 소셜 로그인으로 문서를 통째로 다시 받아도 따라온다.
 * **지우는 때는 넷** — 가져오기를 마쳤을 때 · [가져오기 취소](둘 다 `clearHandoff`) · 읽었는데 30분이 지났거나 손상됐을 때(`load`) ·
 * 작성기를 다시 열 때의 쓸기(`sweepHandoff`).
 * 읽는 쪽은 `useSyncExternalStore`다(서버 그림과 첫 그림은 저장소를 모른다). **읽은 값은 그 화면이 올라 있는 동안만 쥔다** —
 * 저장소에서 지워도 화면은 쥔 값을 그대로 그리다가(지우자마자 「가져올 것이 없습니다」로 깜박이지 않게) 내려갈 때 놓는다.
 * `window`는 함수 안에서만 읽는다 — 서버가 이 모듈을 import해도 된다(`store.ts`와 같은 약속).
 */
const HANDOFF_KEY = 'ntrp:bracket:handoff:v1'

/** 읽어 둔 값 — `undefined`는 아직 읽지 않았다는 뜻이다(스냅샷은 같은 참조를 돌려줘야 한다) */
let held: Handoff | null | undefined
let watchers = 0

/** 저장소에서 읽는다 — 읽지 못한 값(만료 · 손상)은 그 자리에서 지운다 */
function load(): Handoff | null {
    try {
        const text = window.localStorage.getItem(HANDOFF_KEY)
        const found = readHandoff(text, Date.now())
        if (text !== null && !found) window.localStorage.removeItem(HANDOFF_KEY)
        return found
    } catch {
        // 저장소를 못 읽는 브라우저(사생활 보호 모드 · 막힌 쿠키) — 건넬 것이 없다
        return null
    }
}

/** 넣는다 — 저장이 막힌 브라우저면 false(부른 쪽이 그 자리에서 한 줄로 말한다) */
export function saveHandoff(setup: BracketSetup, result: Pick<BracketResult, 'rounds'>): boolean {
    try {
        window.localStorage.setItem(HANDOFF_KEY, packHandoff(setup, result, Date.now()))
    } catch {
        return false
    }
    held = undefined
    return true
}

/** 보는 화면을 센다 — 알릴 변화는 없다(지우는 쪽이 곧 떠난다). 마지막 화면이 내려가면 쥔 값을 놓아 다음에는 저장소에서 다시 읽는다 */
export function subscribeHandoff(): () => void {
    watchers += 1
    return () => {
        watchers -= 1
        if (watchers === 0) held = undefined
    }
}

/** 꺼낸다 — 없으면 null. 같은 값이면 같은 참조다 */
export function getHandoff(): Handoff | null {
    if (held === undefined) held = load()
    return held
}

/** 서버 그림과 첫 그림 — 저장소를 모른다(`undefined` = 아직 읽지 않음). 붙은 뒤에 이 기기의 값으로 다시 그린다 */
export const getServerHandoff = (): undefined => undefined

/** 저장소에서 지운다 — 가져오기를 마쳤거나 취소했다. 화면이 쥔 값은 그 화면이 내려갈 때 놓인다 */
export function clearHandoff(): void {
    try {
        window.localStorage.removeItem(HANDOFF_KEY)
    } catch {
        // 막힌 저장소 — 남은 것이 없다
    }
}

/** 작성기를 열 때의 쓸기 — 쓰지 않고 떠난 꾸러미가 30분을 넘겨 남지 않게 한다(살아 있는 것은 건드리지 않는다) */
export function sweepHandoff(): void {
    load()
}
