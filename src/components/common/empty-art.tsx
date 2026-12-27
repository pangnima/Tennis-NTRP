import { EMPTY_ART_A } from '@/components/common/empty-art-shapes-a'
import { EMPTY_ART_B } from '@/components/common/empty-art-shapes-b'

const ARTS = { ...EMPTY_ART_A, ...EMPTY_ART_B }

export type EmptyArtName = keyof typeof ARTS

/**
 * 빈 상태 그림(12-27) — `public/empty/*.svg`를 `<img>`로 부르던 것을 인라인 SVG로 옮겼다. `<img>` 안에는 CSS 변수가 닿지 않아
 * 색이 파일에 박혀 있었고(라이트 · 다크가 같은 색), 색 지킴이(`colors.test.ts`)의 바깥이었다. 지금은 역할 토큰을 따라간다.
 * 장식이라 보조 기술에는 숨긴다. md = 132×96 · sm = 96×64(`EmptyState`의 두 크기).
 */
export function EmptyArt({ name, size = 'sm' }: { name: EmptyArtName; size?: 'sm' | 'md' }) {
    const md = size === 'md'
    return (
        <svg viewBox="0 0 96 64" width={md ? 132 : 96} height={md ? 96 : 64} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
            {ARTS[name]}
        </svg>
    )
}
