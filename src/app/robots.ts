import type { MetadataRoute } from 'next'

import { DEFAULT_SITE_URL } from '@/lib/site-url'

/**
 * robots.txt — **공개 화면만** 검색에 올린다.
 *   · 연다: 랜딩(`/`) · 사용 가이드(`/guide`) · 약관·방침(`/terms`·`/privacy`) — 로그인 없이 읽는 화면
 *   · 막는다: 로그인 뒤 화면(홈·매칭·쪽지·내 정보·통계·기록)과 관리자 화면. 회원의 기록·이름이 검색 결과에 서면 안 된다
 * 초대 링크(`/matches/join/<token>`·`/invite/<token>`)는 `/matches` 아래라 함께 막히고, 그 화면들도 스스로 noindex다.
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
                disallow: ['/home', '/matches', '/messages', '/me', '/profile', '/admin', '/record'],
            },
        ],
        sitemap: `${BASE}/sitemap.xml`,
        host: BASE,
    }
}
