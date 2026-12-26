// OG 이미지(next/og ImageResponse) 공용 상수·폰트 로더.
// Satori는 가변·woff2 폰트를 못 쓰므로 정적 OTF(Pretendard SemiBold)를 번들해 사용한다.
// 빌드/런타임 모두에서 fs로 읽는다(Turbopack은 file:// fetch 미지원). 배포 번들 포함은
// next.config.ts의 outputFileTracingIncludes로 보장.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// 브랜드 색 — globals.css **다크** 토큰의 수동 미러(공유 이미지는 랜딩과 같은 어두운 톤이다 — 12-10).
// Satori는 CSS 변수를 해석하지 못해 값을 복제해야 한다. 드리프트는
// src/lib/design/colors.test.ts가 globals.css와 대조해 잡는다 (docs/design-system.md §1.4).
// 키를 더하면 그 테스트의 목록에도 올린다(목록 밖의 키가 있으면 테스트가 실패한다).
export const OG = {
    size: { width: 1200, height: 630 },
    background: '#090b0a',      // --background
    foreground: '#ecf0ee',      // --foreground
    muted: '#b2bbb6',           // --muted-foreground — 값이 아닌 글자(보조 줄)
    tile: '#1e2321',            // --secondary — 회색 타일
    brand: '#d8f23b',           // --brand — 볼트 타일·공·강조 글자
    brandForeground: '#111a16', // --brand-foreground — 볼트 위 글자·로고
} as const

/**
 * 랜딩과 같은 사진을 OG 타일 크기(2배)로 미리 자른 판(`src/assets/landing/og-*.jpg`) — 랜딩용 1600px을 그대로 넣으면 PNG가 무거워진다.
 * data URL로 넣는다(Satori는 파일 경로를 못 읽는다). 한 번 읽고 캐시
 */
const photoCache = new Map<string, string>()

export async function loadOgPhoto(name: 'og-clay' | 'og-grass'): Promise<string> {
    const hit = photoCache.get(name)
    if (hit) return hit
    const data = await readFile(join(process.cwd(), `src/assets/landing/${name}.jpg`))
    const url = `data:image/jpeg;base64,${data.toString('base64')}`
    photoCache.set(name, url)
    return url
}

let cachedFont: Buffer | null = null

/** OG 이미지용 정적 한글 폰트(Pretendard SemiBold) 1회 로드 후 캐시. */
export async function loadOgFont(): Promise<Buffer> {
    if (cachedFont) return cachedFont
    cachedFont = await readFile(join(process.cwd(), 'src/lib/og/Pretendard-SemiBold.otf'))
    return cachedFont
}
