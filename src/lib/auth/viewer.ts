import 'server-only'

import { cache } from 'react'

import { createClient } from '@/lib/supabase/server'

/** 화면을 보는 로그인 회원 — 화면이 쓰는 것은 id 하나다 */
export type Viewer = { id: string }

/**
 * **화면을 그릴 때의 로그인 확인은 이것 하나**(12-17 — 페이지 이동 지연 개선 1단계).
 *
 * `getClaims()`는 액세스 토큰(JWT)의 서명을 **서버에서 직접** 검증한다 — 두 프로젝트 모두 비대칭 키(ES256)라
 * 캐시된 공개 키(JWKS)로 끝나고 Auth 서버에 묻지 않는다. 예전 `getUser()`는 화면 한 번에 미들웨어·레이아웃·페이지가
 * 저마다 Auth 서버에 물었다(prod 미들웨어가 싱가포르에서 돌아 p50 129ms · p90 353ms — `docs/perf/navigation-latency.md`).
 * `cache()`라 레이아웃·페이지·도우미가 몇 번 불러도 요청 하나에 한 번이다.
 *
 * **오너 결정 12-17**: 읽기(화면)는 서명 검증, 쓰기(서버 액션)는 `getUser()`로 Auth 서버에 묻는다. 비밀번호 변경·탈퇴로 끊긴
 * 다른 기기는 토큰이 만료될 때(1시간)까지 화면은 볼 수 있고 쓰기는 막힌다 — DB(RLS)는 원래 JWT 서명만 보므로 데이터 범위는 같다.
 * 그래서 `getUser()`는 서버 액션·라우트 핸들러와, JWT에 없는 값(이메일·연결된 로그인)을 읽는 내 정보 화면에만 남는다.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
    const supabase = await createClient()
    const { data } = await supabase.auth.getClaims()
    const id = data?.claims.sub
    return id ? { id } : null
})
