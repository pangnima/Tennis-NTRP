/**
 * 로그인·가입 뒤 돌아갈 곳(`?next=`) 검사 — **같은 사이트의 내부 경로만** 받는다(오픈 리다이렉트 방지).
 *
 * `/`로 시작하고 `//`가 아닌지만 보면 모자란다(12-01): 브라우저와 `new URL()`은 역슬래시를 `/`로 읽고 탭·개행을
 * 지운다 — `/\evil.com`·`/<TAB>/evil.com`이 `//evil.com`이 되어 다른 사이트로 나간다. 그래서 그런 글자를 거절하고,
 * 마지막으로 실제로 풀어 본 주소의 출처가 그대로인지 확인한다.
 */

/** 풀어 볼 때 쓰는 가짜 기준 주소 — 실제 사이트 주소를 몰라도 되는 순수 함수로 남기기 위해 */
const BASE = 'http://internal.invalid'

/** 역슬래시 · 제어문자(탭·개행 포함) */
const UNSAFE_CHARS = /[\\\u0000-\u001f\u007f]/

export function isSafeNext(next: string | null | undefined): next is string {
    if (!next || !next.startsWith('/') || next.startsWith('//')) return false
    if (UNSAFE_CHARS.test(next)) return false
    try {
        return new URL(next, BASE).origin === BASE
    } catch {
        return false
    }
}
