import type { MetadataRoute } from 'next'

import { DEFAULT_SITE_URL } from '@/lib/site-url'

/**
 * sitemap.xml — **공개 정적 화면 다섯**뿐이다(`robots.ts`의 허용 목록과 같은 자리).
 * 회원마다 달라지는 화면(홈·매칭·통계·기록)은 로그인해야 열리고 검색에 올리지 않으므로 싣지 않는다.
 * `lastModified`는 빌드 시각 — 이 화면들의 내용은 배포와 함께 바뀐다.
 */
const BASE = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).replace(/\/$/, '')

export const dynamic = 'force-static'

const PAGES: ReadonlyArray<{ path: string; priority: number; changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly' }> = [
    { path: '/', priority: 1, changeFrequency: 'weekly' },
    { path: '/guide', priority: 0.8, changeFrequency: 'weekly' },
    // 공개 대진표 작성기 — 가입 없이 쓰는 도구라 검색의 입구가 된다
    { path: '/bracket', priority: 0.9, changeFrequency: 'weekly' },
    { path: '/terms', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' },
]

export default function sitemap(): MetadataRoute.Sitemap {
    const lastModified = new Date()
    return PAGES.map((page) => ({
        url: `${BASE}${page.path}`,
        lastModified,
        changeFrequency: page.changeFrequency,
        priority: page.priority,
    }))
}
