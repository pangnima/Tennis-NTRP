import { describe, expect, it } from 'vitest'

import { readRepo, repoHas } from '@/lib/design/testing/repo-files'

/**
 * 인프라 지킴이(5단계, 12-17) — `docs/perf/navigation-latency.md` 4.3의 결정이 조용히 되돌아가지 않게.
 *
 * 왜 필요한가: 셋 다 **고치기 쉬운 대신 되돌아가기 쉬운** 자리다. ① 빈 `fetch` 핸들러는 "설치 조건"이라는
 * 옛 이유로 다시 붙기 쉽다(지금은 설치를 막지 않으면서 요청마다 값을 치른다) ② `proxy.ts`를 `middleware.ts`로
 * 되돌리면 조용히 Edge(싱가포르)로 돌아가고 경고 한 줄만 남는다 ③ 깨우기 핑은 `/api/health`가 **동적**이어야
 * 뜻이 있는데, 정적 프리렌더가 되면 CDN이 응답해 함수가 안 깨어난다(그리고 조용하다).
 */

/** 주석을 걷은 코드만 본다 — "빈 fetch 핸들러는 두지 않는다"는 설명 문장을 코드로 읽지 않게(sqlCode와 같은 이유) */
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/[^\n]*$/gm, '')

describe('서비스 워커 — 가로채지 않는다', () => {
    const sw = code(readRepo('public/sw.js'))

    it('fetch 리스너가 없다 — 빈 핸들러도 두지 않는다(설치 조건은 fetch 핸들러와 무관)', () => {
        expect(sw).not.toMatch(/addEventListener\(\s*['"]fetch['"]/)
        expect(sw).not.toMatch(/respondWith\s*\(/) // 캐시·가로채기 없음
    })

    it('푸시는 그대로 — push · notificationclick 리스너가 있고, 등록 주소는 /sw.js다', () => {
        expect(sw).toMatch(/addEventListener\(\s*['"]push['"]/)
        expect(sw).toMatch(/addEventListener\(\s*['"]notificationclick['"]/)
        expect(readRepo('src/components/pwa/service-worker-register.tsx')).toContain("register('/sw.js'")
    })
})

describe('프록시 — Node 런타임(서울 함수 리전)', () => {
    it('src/proxy.ts가 proxy를 내보내고, middleware.ts는 없다', () => {
        expect(repoHas('src/proxy.ts')).toBe(true)
        expect(repoHas('src/middleware.ts')).toBe(false)
        expect(readRepo('src/proxy.ts')).toMatch(/export async function proxy\(/)
    })

    it('matcher를 그대로 둔다 — 정적 자산·서비스 워커·매니페스트는 프록시 밖', () => {
        const proxy = readRepo('src/proxy.ts')
        expect(proxy).toContain('_next/static')
        expect(proxy).toContain('sw\\\\.js$')
        expect(proxy).toContain('manifest\\\\.webmanifest$')
    })

    it('프록시가 돈 리전을 응답 헤더로 알린다 — 리다이렉트는 x-vercel-id에 리전이 없다', () => {
        expect(readRepo('src/proxy.ts')).toContain("headers.set('x-ntrp-proxy-region'")
    })

    it('함수 리전은 서울 · Fluid compute — vercel.json', () => {
        const vercel = JSON.parse(readRepo('vercel.json')) as { regions?: string[]; fluid?: boolean }
        expect(vercel.regions).toEqual(['icn1'])
        expect(vercel.fluid).toBe(true)
    })
})

describe('깨우기 핑 — /api/health는 DB를 건드리지 않는다', () => {
    const health = code(readRepo('src/app/api/health/route.ts'))

    it('동적이다 — 정적 프리렌더면 CDN이 응답해 함수가 안 깨어난다', () => {
        expect(health).toMatch(/export const dynamic = 'force-dynamic'/)
    })

    it('세션·DB·Supabase를 읽지 않는다(부하 0) — 무활동 정지는 /api/keepalive 몫', () => {
        expect(health).not.toMatch(/supabase|createClient|getUser|getClaims|cookies\(/)
    })
})
