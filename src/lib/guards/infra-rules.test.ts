import { describe, expect, it } from 'vitest'

import { readRepo, repoHas } from '@/lib/design/testing/repo-files'
import { isCommentLine, SOURCE_FILES } from '@/lib/design/testing/source-files'
import { buildTabItems, HOME_PATH } from '@/lib/nav-items'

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

    it('공개 정적 경로는 프록시 밖 — 가이드·대진표 작성기·약관·방침·검색 파일·OG·API(12-17 밤, 싱가포르 왕복 0.1~0.25초를 물지 않게)', () => {
        const matcher = readRepo('src/proxy.ts').match(/matcher: \[\s*'([^']+)'/)?.[1] ?? ''
        const pattern = new RegExp(`^${matcher.replace(/\\\\/g, '\\')}$`)
        // `/invite/[token]/opengraph-image`(12-18) — 미리보기 그림은 세션과 상관없다(카카오·슬랙의 크롤러가 직접 부른다)
        for (const path of ['/guide', '/terms', '/privacy', '/bracket', '/robots.txt', '/sitemap.xml', '/opengraph-image', '/invite/abc123/opengraph-image', '/bracket/opengraph-image', '/api/health', '/api/keepalive', '/api/push/dispatch', '/api/weekly-report']) {
            expect(pattern.test(path), `${path}는 프록시 밖이어야 한다`).toBe(false)
        }
        for (const path of ['/', '/login', '/home', '/matches', '/matches/abc', '/invite/abc123', '/community', '/guide-x', '/bracket-x', '/bracket/abc', '/api/other']) {
            expect(pattern.test(path), `${path}는 프록시를 지나야 한다(세션 갱신·리다이렉트)`).toBe(true)
        }
    })

    it('초대 링크의 OG 이미지 · 경기 결과 공유 카드도 배포 번들에 폰트를 싣는다 — 없으면 운영에서 글자가 빈 카드가 된다', () => {
        const config = readRepo('next.config.ts')
        const includes = config.match(/outputFileTracingIncludes: \{[\s\S]*?\n    \}/)?.[0] ?? ''
        // 키는 glob이다 — 초대 라우트 이름에 해시가 붙고(`opengraph-image-1u5xci`) `[token]`는 glob의 문자 클래스다
        for (const route of ["'/opengraph-image'", "'/invite/*/opengraph-image*'", "'/games/share/*'"]) {
            expect(includes, `${route} 라우트의 폰트 추적 설정이 없다`).toContain(route)
        }
        expect(includes.match(/Pretendard-SemiBold\.otf/g)).toHaveLength(3)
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

/**
 * 콜드 경로 지킴이(12-23) — `docs/perf/navigation-latency.md` 4.5. 회원이 적어 거의 모든 진입이 식은 채 시작하는 서비스라,
 * 아래 넷은 **따뜻할 때는 차이가 안 보여** 조용히 되돌아가기 쉽다(되돌아가도 테스트·화면은 멀쩡하다).
 */
describe('콜드 경로 — 쉬었다 온 첫 화면이 기다리지 않아도 되는 것', () => {
    it('getClaims는 공개 키를 쥐고 부른다 — 새로 뜬 인스턴스마다 JWKS를 받아 오지 않게(lib/supabase/jwks.ts)', () => {
        const bare = SOURCE_FILES.flatMap((f) => f.text.split('\n').flatMap((line, i) =>
            !isCommentLine(line) && /auth\.getClaims\(/.test(line) && !line.includes('{ jwks: pinnedJwks() }') ? [`${f.rel}:${i + 1}`] : []))
        expect(bare, 'supabase.auth.getClaims(undefined, { jwks: pinnedJwks() })로 부른다').toEqual([])
        // 프록시와 화면의 로그인 확인 — 두 길 모두 있어야 한다
        expect(readRepo('src/lib/supabase/middleware.ts')).toContain('{ jwks: pinnedJwks() }')
        expect(readRepo('src/lib/auth/viewer.ts')).toContain('{ jwks: pinnedJwks() }')
    })

    it('설치한 앱은 홈에서 연다 — 정체(id)는 그대로 두고 시작 주소만(진입마다 `/` → `/home` 307 한 번을 물지 않게)', () => {
        const manifest = code(readRepo('src/app/manifest.ts'))
        expect(manifest).toMatch(/id: '\/',/)
        expect(manifest).toContain(`start_url: '${HOME_PATH}'`)
    })

    it('셸 레이아웃의 첫 글자는 DB를 기다리지 않는다 — 프로필 조회는 <Suspense> 안의 MainShell이 한다', () => {
        const layout = code(readRepo('src/app/(main)/layout.tsx'))
        const entry = layout.slice(layout.indexOf('export default async function MainLayout'), layout.indexOf('async function MainShell'))
        expect(entry).toContain('<Suspense fallback={<ShellSkeleton')
        expect(entry, 'MainLayout이 기다리는 것은 getViewer(서명 검증) 하나다').not.toMatch(/fetch[A-Z]\w*\(|\.from\(|\.rpc\(/)
        expect(entry.match(/await /g)).toHaveLength(1)
    })

    it('빈 틀(ShellSkeleton)은 서버에서 그대로 나가는 그림이다 — 누를 것도 클라이언트 코드도 없다', () => {
        const skeleton = code(readRepo('src/components/common/shell-skeleton.tsx'))
        expect(skeleton).not.toMatch(/'use client'|<Link|<a |<button|href=/)
    })

    it('하단 탭의 네 칸이 가는 곳은 통째로 받아 두고, 그 페이지는 낡은 값을 뒤에서 다시 받는다(lib/navigation/freshness.ts)', () => {
        const roots = buildTabItems('me').filter((item) => !item.opensSheet)
        expect(roots.map((item) => item.prefetchFull)).toEqual([true, true, true, true])
        expect(readRepo('src/components/common/mobile-tab-bar.tsx')).toContain('prefetch={navPrefetch(item, pathname)}')
        expect(readRepo('src/components/common/sidebar-nav-row.tsx')).toContain('prefetch={navPrefetch(item, pathname)}')
        // 받아 둔 화면은 낡을 수 있다 — 통째로 받는 페이지에는 다시 받는 조각이 꼭 있어야 한다
        // 모임 칸은 클럽으로 가고, 클럽 스위치가 꺼진 배포에서는 커뮤니티로 간다 — 두 페이지 모두 지킨다
        expect(buildTabItems('me', true).map((item) => item.href)).toEqual(['/home', '/matches', '/record', '/clubs', '/profile/me'])
        expect(buildTabItems('me', false)[3].href).toBe('/community')
        for (const page of ['home', 'matches', 'clubs', 'community', 'profile/[userId]']) {
            expect(readRepo(`src/app/(main)/${page}/page.tsx`), page).toContain('<FreshOnArrival renderedAt={requestNow()} />')
        }
        expect(readRepo('src/app/(main)/layout.tsx')).toContain('<FreshnessRoot serverNow={requestNow()} />')
    })
})
