import { SYMBOL, SYMBOL_VIEWBOX, WORDMARK, WORDMARK_RATIO, WORDMARK_VIEWBOX } from '@/lib/brand/logo-paths'

/**
 * 공유 이미지용 로고 — 화면의 `BrandSymbol`·`BrandWordmark`(`tone="mono"`)와 **같은 도형**을 한 가지 색 값으로 그린다.
 * Satori는 클래스와 `currentColor`를 못 읽어 색과 크기를 값으로 받는다. 배지는 그리지 않는다(노랑 타일이 배지다).
 */
export function OgSymbol({ size, color }: { size: number; color: string }) {
    return (
        <svg viewBox={SYMBOL_VIEWBOX} width={size} height={size} fill="none">
            <g stroke={color} strokeLinecap="round" strokeLinejoin="round">
                <path d={SYMBOL.trail.d} strokeWidth={SYMBOL.trail.width} />
                <circle cx={SYMBOL.ball.cx} cy={SYMBOL.ball.cy} r={SYMBOL.ball.r} strokeWidth={SYMBOL.ball.width} />
                {SYMBOL.seams.map((seam) => <path key={seam.d} d={seam.d} strokeWidth={seam.width} />)}
            </g>
        </svg>
    )
}

/** `height` = 대문자 높이. 폭은 비율을 따른다 */
export function OgWordmark({ height, color }: { height: number; color: string }) {
    const { dot } = WORDMARK
    return (
        <svg viewBox={WORDMARK_VIEWBOX} width={Math.round(height * WORDMARK_RATIO)} height={height} fill="none">
            <g fill={color}>
                {[...WORDMARK.ntrp, ...WORDMARK.me].map((p) => <path key={p.d} d={p.d} fillRule={'evenodd' in p ? 'evenodd' : undefined} />)}
            </g>
            <g stroke={color} strokeLinecap="round">
                <circle cx={dot.cx} cy={dot.cy} r={dot.r} strokeWidth={dot.width} />
                {dot.seams.map((seam) => <path key={seam.d} d={seam.d} strokeWidth={seam.width} />)}
            </g>
        </svg>
    )
}
