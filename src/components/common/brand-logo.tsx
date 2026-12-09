import { cn } from '@/lib/utils'

/**
 * 브랜드 로고(ntrp.me, A안) — 심볼(노란 배지 + 「n」 궤적과 공) + 워드마크(NTRP · 공 모양 점 · me).
 * 원본은 `public/logos/option_a_*.svg`. 색은 파일의 hex가 아니라 역할 토큰으로 읽는다:
 * 배지 = spot-solid, 선 = spot-foreground(테마와 무관하게 같은 모양),
 * 「NTRP」 = currentColor(부모 글자색 — 다크에서도 보인다), 「me」 = spot(테마마다 읽히는 노랑).
 */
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

export function BrandSymbol({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 120 120" className={cn('shrink-0', className)} fill="none" aria-hidden="true">
            <rect width="120" height="120" rx="28" className="fill-spot-solid" />
            <g className="stroke-spot-foreground" strokeLinecap="round" strokeLinejoin="round">
                <path d="M24 91C30 60 40 42 49 44C57 46 53 88 67 90C76 91 82 81 86 72" strokeWidth="8.5" />
                <circle cx="84" cy="40" r="17.5" strokeWidth="5.5" />
                <path d="M67 41Q81 37 86 23" strokeWidth="4" />
                <path d="M82 57Q87 43 101 39" strokeWidth="4" />
            </g>
        </svg>
    )
}

/** 워드마크만 — 높이는 대문자 높이다(viewBox를 글자에 맞춰 잘랐다). 폭은 비율을 따른다. */
export function BrandWordmark({ className }: { className?: string }) {
    return (
        <svg viewBox="3 13 364 59" className={cn('w-auto shrink-0', className)} fill="none" role="img" aria-label="ntrp.me">
            <g fill="currentColor">
                <path d="M4 70V14H18.5L41.5 48.5V14H55V70H40.5L17.5 35.5V70Z" />
                <path d="M63 14H111V26.5H94V70H80V26.5H63Z" />
                <path fillRule="evenodd" d="M119 14H147C160 14 168 20.5 168 31.5C168 39.5 163.5 45.2 156 47.8L169.5 70H154L142.5 49.5H133V70H119ZM133 25.5V38.5H146C151.2 38.5 154 36 154 32C154 28 151.2 25.5 146 25.5Z" />
                <path fillRule="evenodd" d="M177 14H204C217 14 225 20.5 225 32C225 43.5 217 50 204 50H191V70H177ZM191 25.5V38.5H203C208.2 38.5 211 36 211 32C211 28 208.2 25.5 203 25.5Z" />
            </g>
            <g className="stroke-spot-foreground" strokeLinecap="round">
                <circle cx="233" cy="61.5" r="8.2" className="fill-spot-solid" strokeWidth="1.8" />
                <path d="M225.4 62Q231.5 60.5 234 53.8" strokeWidth="1.6" />
                <path d="M232 69.2Q234.5 62.5 240.6 61" strokeWidth="1.6" />
            </g>
            <g className="fill-spot">
                <path d="M248 28H259.5V33.5C262 29.8 266.2 27.5 271.5 27.5C276.8 27.5 280.8 29.8 283 34C286 29.8 290.5 27.5 296 27.5C304 27.5 309 32.5 309 41.5V70H297.5V43.5C297.5 39 295 36.8 291.2 36.8C287.2 36.8 284.5 39.2 284.5 44V70H273V43.5C273 39 270.5 36.8 266.8 36.8C262.8 36.8 259.5 39.2 259.5 44V70H248Z" />
                <path fillRule="evenodd" d="M366 49.5C366 36 357 27.5 343.5 27.5C329.5 27.5 320.5 36.2 320.5 49C320.5 62 329.5 70.5 344.5 70.5C353.5 70.5 360.5 67 364.5 61.5L355.5 55.5C353 59 349.5 61 344.5 61C337.8 61 333.2 57.8 332.2 52.5H365.8C365.9 51.5 366 50.5 366 49.5ZM332.5 44.5C333.5 39.2 337.8 36.2 343.5 36.2C349.2 36.2 353.2 39.2 354 44.5Z" />
            </g>
        </svg>
    )
}
