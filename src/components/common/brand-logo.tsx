import { SYMBOL, SYMBOL_VIEWBOX, WORDMARK, WORDMARK_VIEWBOX } from '@/lib/brand/logo-paths'
import { cn } from '@/lib/utils'

/**
 * 브랜드 로고(ntrp.me, A안) — 심볼(볼트 배지 + 「n」 궤적과 공) + 워드마크(NTRP · 공 모양 점 · me).
 * 도형은 `lib/brand/logo-paths.ts`(공유 이미지와 함께 읽는다), 색은 파일의 hex가 아니라 역할 토큰으로 읽는다:
 * 배지 = brand(볼트), 배지 안의 선 = brand-foreground(잉크 — 테마와 무관하게 같은 모양), 워드마크의 공 = brand + brand-line(코트 그린 테두리),
 * 「NTRP」 = currentColor(부모 글자색 — 다크에서도 보인다), 「me」 = primary(테마마다 읽히는 코트 그린).
 *
 * `tone="mono"` — **색 면 위**(랜딩의 볼트 타일)에 올릴 때. 배지를 그리지 않고 전부 부모 글자색 한 가지로 그린다
 * (볼트 면 위에서는 볼트 배지가 사라진다).
 */
type Tone = 'brand' | 'mono'

type BrandLogoProps = {
    wordmark?: boolean
    size?: 'sm' | 'md'
    className?: string
}

const SIZE = {
    sm: { symbol: 'size-6', wordmark: 'h-3.5' },
    md: { symbol: 'size-8', wordmark: 'h-4.5' },
} as const

export function BrandLogo({ wordmark = true, size = 'md', className }: BrandLogoProps) {
    const s = SIZE[size]
    return (
        <span className={cn('inline-flex items-center gap-2', className)}>
            <BrandSymbol className={s.symbol} />
            {wordmark ? <BrandWordmark className={s.wordmark} /> : null}
        </span>
    )
}

export function BrandSymbol({ className, tone = 'brand' }: { className?: string; tone?: Tone }) {
    const mono = tone === 'mono'
    return (
        <svg viewBox={SYMBOL_VIEWBOX} className={cn('shrink-0', className)} fill="none" aria-hidden="true">
            {!mono && <rect width={SYMBOL.size} height={SYMBOL.size} rx={SYMBOL.badgeRadius} className="fill-brand" />}
            <g className={mono ? 'stroke-current' : 'stroke-brand-foreground'} strokeLinecap="round" strokeLinejoin="round">
                <path d={SYMBOL.trail.d} strokeWidth={SYMBOL.trail.width} />
                <circle cx={SYMBOL.ball.cx} cy={SYMBOL.ball.cy} r={SYMBOL.ball.r} strokeWidth={SYMBOL.ball.width} />
                {SYMBOL.seams.map((seam) => <path key={seam.d} d={seam.d} strokeWidth={seam.width} />)}
            </g>
        </svg>
    )
}

/** 워드마크만 — 높이는 대문자 높이다(viewBox를 글자에 맞춰 잘랐다). 폭은 비율을 따른다. */
export function BrandWordmark({ className, tone = 'brand' }: { className?: string; tone?: Tone }) {
    const mono = tone === 'mono'
    const { dot } = WORDMARK
    return (
        <svg viewBox={WORDMARK_VIEWBOX} className={cn('w-auto shrink-0', className)} fill="none" role="img" aria-label="ntrp.me">
            <g fill="currentColor">
                {WORDMARK.ntrp.map((p) => <path key={p.d} d={p.d} fillRule={'evenodd' in p ? 'evenodd' : undefined} />)}
            </g>
            <g className={mono ? 'stroke-current' : 'stroke-brand-line'} strokeLinecap="round">
                <circle cx={dot.cx} cy={dot.cy} r={dot.r} className={mono ? undefined : 'fill-brand'} strokeWidth={dot.width} />
                {dot.seams.map((seam) => <path key={seam.d} d={seam.d} strokeWidth={seam.width} />)}
            </g>
            <g className={mono ? 'fill-current' : 'fill-primary'}>
                {WORDMARK.me.map((p) => <path key={p.d} d={p.d} fillRule={'evenodd' in p ? 'evenodd' : undefined} />)}
            </g>
        </svg>
    )
}
