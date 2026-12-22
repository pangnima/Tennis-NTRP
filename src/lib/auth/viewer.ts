import 'server-only'

import { cache } from 'react'

import { pinnedJwks } from '@/lib/supabase/jwks'
import { createClient } from '@/lib/supabase/server'

/** 화면을 보는 로그인 회원 — 화면이 쓰는 것은 id 하나다 */
export type Viewer = { id: string }

/**
 * 토큰(서명 검증을 마친 JWT)에서 읽는 계정 정보 — 내 정보 화면이 쓴다.
 * `providers` = 이 계정이 가진 로그인 수단(GoTrue가 `auth.identities`에서 파생해 토큰에 싣는다).
 * 비밀번호로 로그인하는 계정인가는 이 목록 하나로 정해진다(`hasPasswordIdentity`).
 */
export type ViewerAccount = { id: string; email: string | null; providers: string[] }

/**
 * 요청 하나에 한 번 — `getClaims()`로 토큰을 **서버에서 직접** 검증한다(두 프로젝트 모두 비대칭 키(ES256)라
 * 공개 키(JWKS)로 끝나고 Auth 서버에 묻지 않는다). 예전 `getUser()`는 화면 한 번에 미들웨어·레이아웃·페이지가
 * 저마다 Auth 서버에 물었다(prod 미들웨어가 싱가포르에서 돌아 p50 129ms · p90 353ms — `docs/perf/navigation-latency.md`).
 *
 * ⚠ **「네트워크 0」은 공개 키를 쥐고 있을 때다**(12-23). 라이브러리는 그 키를 인스턴스마다 처음 한 번 받아 와 10분만 기억한다 —
 * 회원이 적어 함수가 거의 매번 새로 뜨는 운영에서는 진입마다(그리고 라우트를 옮길 때마다) 0.27초가 붙었다.
 * 그래서 `SUPABASE_JWKS` 환경변수의 키를 넘긴다(`lib/supabase/jwks.ts` — 없으면 예전처럼 받아 온다).
 *
 * **오너 결정 12-17 · 12-23**: 읽기(화면)는 서명 검증, 쓰기(서버 액션)는 `getUser()`로 Auth 서버에 묻는다. 비밀번호 변경·탈퇴로 끊긴
 * 다른 기기는 토큰이 만료될 때까지 화면은 볼 수 있고 쓰기는 막힌다(토큰 수명은 Supabase 대시보드의 설정 — 오너 결정 12-23로 1시간 → 8시간:
 * 쉬었다 온 첫 화면이 프록시의 토큰 재발급 1.2~1.5초를 물지 않게) — DB(RLS)는 원래 JWT 서명만 보므로 데이터 범위는 같다.
 * 그래서 `getUser()`는 서버 액션·라우트 핸들러에만 남는다.
 *
 * ⚠ **12-17 4단계**: 내 정보(`/profile/settings`)도 이 값으로 그린다 — 이메일·연결된 로그인은 토큰에 이미 있다
 * (`email`·`app_metadata.providers`). 예 전에는 이 화면만 `auth.getUser()`로 Auth 서버를 한 번 더 다녀왔다.
 */
const readAccount = cache(async (): Promise<ViewerAccount | null> => {
    const supabase = await createClient()
    const { data } = await supabase.auth.getClaims(undefined, { jwks: pinnedJwks() })
    const claims = data?.claims
    const id = claims?.sub
    if (!id) return null
    const providers = claims?.app_metadata?.providers
    return {
        id,
        email: typeof claims?.email === 'string' ? claims.email : null,
        providers: Array.isArray(providers) ? providers.filter((p): p is string => typeof p === 'string' && p.length > 0) : [],
    }
})

/** 화면의 로그인 확인 — 이 하나(12-17 1단계). `cache()`라 레이아웃·페이지·도우미가 몇 번 불러도 요청 하나에 한 번 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
    const account = await readAccount()
    return account ? { id: account.id } : null
})

/** 내 정보 화면용 — 이메일·로그인 수단까지. 같은 `getClaims()` 한 번을 나눠 쓴다 */
export const getViewerAccount = cache(async (): Promise<ViewerAccount | null> => readAccount())
