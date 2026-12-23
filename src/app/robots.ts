import type { MetadataRoute } from 'next'

import { PROTECTED_PREFIXES } from '@/lib/auth/protected-paths'
import { DEFAULT_SITE_URL } from '@/lib/site-url'

/**
 * robots.txt — **공개 화면만** 검색에 올린다.
 *   · 연다: 랜딩(`/`) · 사용 가이드(`/guide`) · 대진표 작성기(`/bracket`) · 약관·방침(`/terms`·`/privacy`) — 로그인 없이 여는 화면
 *   · 막는다: 로그인해야 여는 화면 전부 — 미들웨어의 보호 라우트와 **같은 표**(`PROTECTED_PREFIXES`, 12-16 — 따로 적던 목록은
 *     경기 결과·랭킹·커뮤니티·온보딩을 빠뜨렸다). 회원의 기록·이름이 검색 결과에 서면 안 된다
 * 초대 링크 착지(`/matches/join/<token>`)는 `/matches` 아래라 함께 막힌다. 초대 화면(`/invite/<token>`)은 공개 화면이라 목록에 없고
 * 스스로 noindex다(링크를 받은 사람만 여는 화면이라 검색에 서지 않는다).
 * `sitemap`은 절대 주소여야 한다 — 검색 로봇이 다른 도메인에서도 읽으므로 배포 도메인(`NEXT_PUBLIC_SITE_URL`)으로 적는다.
 */
const BASE = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).replace(/\/$/, '')

export const dynamic = 'force-static'

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: [...PROTECTED_PREFIXES],
            },
        ],
        sitemap: `${BASE}/sitemap.xml`,
        host: BASE,
    }
}
