import type { SupabaseClient } from '@supabase/supabase-js'

type ClaimsOptions = NonNullable<Parameters<SupabaseClient['auth']['getClaims']>[1]>

/** `getClaims`가 받는 공개 키 묶음(JWKS) — 타입은 라이브러리의 것을 그대로 따른다 */
export type Jwks = NonNullable<ClaimsOptions['jwks']>
type Jwk = Jwks['keys'][number]

function isJwk(value: unknown): value is Jwk {
    if (typeof value !== 'object' || value === null) return false
    const key = value as Record<string, unknown>
    return typeof key.kty === 'string' && typeof key.kid === 'string' && key.kid.length > 0
}

/**
 * 환경변수에 적어 둔 JWKS(JSON)를 읽는다 — 비었거나 모양이 틀리면 `undefined`(= 지금처럼 Auth 서버에서 받아 온다).
 * 순수 함수라 테스트가 값만 넣어 본다(`jwks.test.ts`).
 */
export function parseJwks(raw: string | undefined): Jwks | undefined {
    if (!raw || raw.trim() === '') return undefined
    try {
        const parsed: unknown = JSON.parse(raw)
        if (typeof parsed !== 'object' || parsed === null) return undefined
        const keys = (parsed as { keys?: unknown }).keys
        if (!Array.isArray(keys)) return undefined
        const valid = keys.filter(isJwk)
        return valid.length > 0 ? { keys: valid } : undefined
    } catch {
        return undefined
    }
}

/**
 * 서명 검증에 쓸 공개 키를 **미리 쥐고 시작한다**(12-23 — `docs/perf/navigation-latency.md` 4.5).
 *
 * `getClaims()`는 서명을 서버에서 직접 검증하지만, 공개 키(JWKS)는 인스턴스가 처음 뜰 때 Auth 서버에서 받아 와
 * 10분만 기억한다. 회원이 적어 프록시도 함수도 거의 매번 새로 뜨는 이 서비스에서는 그 조회가 진입마다
 * 프록시 0.18~0.38초 + 함수 0.27초씩 붙었고(운영 로그 12-21~22), 라우트를 옮길 때도 다시 나갔다.
 * `SUPABASE_JWKS`에 그 JSON을 넣어 두면 `getClaims(undefined, { jwks })`가 조회 없이 검증한다.
 *
 * **없어도 동작한다** — 값이 없거나, 토큰의 `kid`가 이 묶음에 없으면(서명 키 교체) 라이브러리가 지금처럼 받아 온다.
 * 값은 **공개 키**라 비밀이 아니다(`<프로젝트 주소>/auth/v1/.well-known/jwks.json`이 누구에게나 준다).
 * ⚠ 서명 키를 **폐기(revoke)** 하면 이 값도 함께 바꾸고 다시 배포한다 — 적어 둔 키는 조회 없이 믿기 때문이다
 * (`docs/setup-and-release.md` 「환경변수」).
 */
export function pinnedJwks(): Jwks | undefined {
    return parseJwks(process.env.SUPABASE_JWKS)
}
