import { describe, expect, it } from 'vitest'

import { readRepo, repoHas } from '@/lib/design/testing/repo-files'

/**
 * 인프라 지킴이(5단계, 12-17) — `docs/perf/navigation-latency.md` 4.3의 결정이 조용히 되돌아가지 않게.
 *
 * 왜 필요한가: 셋 다 **고치기 쉬운 대신 되돌아가기 쉬운** 자리다. ① 빈 `fetch` 핸들러는 "설치 조건"이라는
 * 옛 이유로 다시 붙기 쉽다(지금은 설치를 막지 않으면서 요청마다 값을 치른다) ② `proxy.ts`(Next 16 규약)를 `middleware.ts`로
 * 되돌리면 폐기 경고 한 줄만 남고 조용히 Edge로 돌아간다. ⚠ 프록시가 **어디서** 도는지는 코드가 정하지 못한다 — Vercel Routing
 * Middleware는 함수 리전과 무관하게 요청 가까운 리전에서 돈다(운영 실측 sin1, 12-17 밤). 그래서 세션이 필요 없는 공개 정적
 * 경로는 matcher에서 빼 그 왕복을 물지 않게 한다 ③ 깨우기 핑은 `/api/health`가 **동적**이어야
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

describe('프록시 — Next 16 규약 · 필요한 요청만', () => {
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

    it('공개 정적 경로는 프록시 밖 — 가이드·약관·방침·검색 파일·OG·API(12-17 밤, 싱가포르 왕복 0.1~0.25초를 물지 않게)', () => {
        const matcher = readRepo('src/proxy.ts').match(/matcher: \[\s*'([^']+)'/)?.[1] ?? ''
        const pattern = new RegExp(`^${matcher.replace(/\\\\/g, '\\')}$`)
        // `/invite/[token]/opengraph-image`(12-18) — 미리보기 그림은 세션과 상관없다(카카오·슬랙의 크롤러가 직접 부른다)
        for (const path of ['/guide', '/terms', '/privacy', '/robots.txt', '/sitemap.xml', '/opengraph-image', '/invite/abc123/opengraph-image', '/api/health', '/api/keepalive', '/api/push/dispatch']) {
            expect(pattern.test(path), `${path}는 프록시 밖이어야 한다`).toBe(false)
        }
        for (const path of ['/', '/login', '/home', '/matches', '/matches/abc', '/invite/abc123', '/community', '/guide-x', '/api/other']) {
            expect(pattern.test(path), `${path}는 프록시를 지나야 한다(세션 갱신·리다이렉트)`).toBe(true)
        }
    })

    it('초대 링크의 OG 이미지도 배포 번들에 폰트를 싣는다 — 없으면 운영에서 글자가 빈 카드가 된다', () => {
        const config = readRepo('next.config.ts')
        const includes = config.match(/outputFileTracingIncludes: \{[\s\S]*?\n    \}/)?.[0] ?? ''
        // 키는 glob이다 — 초대 라우트 이름에 해시가 붙고(`opengraph-image-1u5xci`) `[token]`는 glob의 문자 클래스다
        for (const route of ["'/opengraph-image'", "'/invite/*/opengraph-image*'"]) {
            expect(includes, `${route} 라우트의 폰트 추적 설정이 없다`).toContain(route)
        }
        expect(includes.match(/Pretendard-SemiBold\.otf/g)).toHaveLength(2)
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
