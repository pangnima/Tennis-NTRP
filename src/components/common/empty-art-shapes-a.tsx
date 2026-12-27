import type { ReactNode } from 'react'

/** 빈 상태 그림의 도형 — 96×64 그리드. 색은 역할 토큰만(회색 선 = `muted-foreground`, 강조 = `primary`) — `empty-art.tsx`가 그린다 */
export const EMPTY_ART_A = {
    activity: (
        <>
            <line className="stroke-muted-foreground" x1="10" y1="50" x2="86" y2="50" strokeWidth="1.6" opacity=".45"/>
            <rect className="fill-muted-foreground" x="18" y="18" width="10" height="32" rx="2.5" opacity=".28"/>
            <rect className="fill-muted-foreground" x="34" y="28" width="10" height="22" rx="2.5" opacity=".28"/>
            <rect className="fill-muted-foreground" x="50" y="12" width="10" height="38" rx="2.5" opacity=".28"/>
            <rect className="fill-muted-foreground" x="66" y="34" width="10" height="16" rx="2.5" opacity=".28"/>
            <rect className="fill-primary" x="74" y="22" width="10" height="28" rx="2.5"/>
        </>
    ),
    'court-surface': (
        <>
            <rect className="stroke-muted-foreground" x="14" y="20" width="20" height="24" rx="3" strokeWidth="1.8"/>
            <line className="stroke-muted-foreground" x1="14" y1="32" x2="34" y2="32" strokeWidth="1.4" opacity=".5"/>
            <rect className="stroke-primary" x="38" y="20" width="20" height="24" rx="3" strokeWidth="2"/>
            <line className="stroke-primary" x1="38" y1="32" x2="58" y2="32" strokeWidth="1.4" opacity=".6"/>
            <circle className="fill-primary" cx="48" cy="26.5" r="1.6" stroke="none"/>
            <rect className="stroke-muted-foreground" x="62" y="20" width="20" height="24" rx="3" strokeWidth="1.8"/>
            <line className="stroke-muted-foreground" x1="66" y1="24" x2="78" y2="40" strokeWidth="1" opacity=".4"/>
            <line className="stroke-muted-foreground" x1="66" y1="32" x2="74" y2="40" strokeWidth="1" opacity=".4"/>
        </>
    ),
    diagnosis: (
        <>
            <path className="stroke-muted-foreground" d="M48.0 12.0 L65.3 22.0 L65.3 42.0 L48.0 52.0 L30.7 42.0 L30.7 22.0Z" strokeWidth="1.6" opacity=".5"/>
            <line className="stroke-muted-foreground" x1="48" y1="32" x2="48.0" y2="12.0" strokeWidth="1" opacity=".25"/>
            <line className="stroke-muted-foreground" x1="48" y1="32" x2="65.3" y2="22.0" strokeWidth="1" opacity=".25"/>
            <line className="stroke-muted-foreground" x1="48" y1="32" x2="65.3" y2="42.0" strokeWidth="1" opacity=".25"/>
            <line className="stroke-muted-foreground" x1="48" y1="32" x2="48.0" y2="52.0" strokeWidth="1" opacity=".25"/>
            <line className="stroke-muted-foreground" x1="48" y1="32" x2="30.7" y2="42.0" strokeWidth="1" opacity=".25"/>
            <line className="stroke-muted-foreground" x1="48" y1="32" x2="30.7" y2="22.0" strokeWidth="1" opacity=".25"/>
            <path className="stroke-primary fill-primary" d="M48.0 16.0 L57.5 26.5 L63.6 41.0 L48.0 41.0 L35.0 39.5 L37.6 26.0Z" strokeWidth="2" fillOpacity=".14"/>
        </>
    ),
    doubles: (
        <>
            <rect className="stroke-muted-foreground" x="32" y="10" width="32" height="44" rx="2" strokeWidth="1.8"/>
            <line className="stroke-muted-foreground" x1="32" y1="32" x2="64" y2="32" strokeWidth="1.6"/>
            <line className="stroke-muted-foreground" x1="38" y1="10" x2="38" y2="54" strokeWidth="1" opacity=".4"/>
            <line className="stroke-muted-foreground" x1="58" y1="10" x2="58" y2="54" strokeWidth="1" opacity=".4"/>
            <line className="stroke-primary" x1="32" y1="11.5" x2="64" y2="11.5" strokeWidth="2.4"/>
            <line className="stroke-primary" x1="32" y1="52.5" x2="64" y2="52.5" strokeWidth="2.4"/>
            <circle className="fill-primary" cx="44" cy="40" r="2.8" stroke="none"/>
            <circle className="fill-primary" cx="52" cy="40" r="2.8" stroke="none"/>
        </>
    ),
    'empty-doubles': (
        <>
            <rect className="stroke-muted-foreground" x="33" y="8" width="30" height="48" rx="2" strokeWidth="2"/>
            <line className="stroke-muted-foreground" x1="39" y1="8" x2="39" y2="56" strokeWidth="1" opacity=".4"/>
            <line className="stroke-muted-foreground" x1="57" y1="8" x2="57" y2="56" strokeWidth="1" opacity=".4"/>
            <line className="stroke-muted-foreground" x1="33" y1="32" x2="63" y2="32" strokeWidth="1.6"/>
            <line className="stroke-muted-foreground" x1="39" y1="20" x2="57" y2="20" strokeWidth="1" opacity=".4"/>
            <line className="stroke-muted-foreground" x1="39" y1="44" x2="57" y2="44" strokeWidth="1" opacity=".4"/>
            <line className="stroke-primary" x1="33" y1="9.3" x2="63" y2="9.3" strokeWidth="2.6"/>
            <line className="stroke-primary" x1="33" y1="54.7" x2="63" y2="54.7" strokeWidth="2.6"/>
            <circle className="fill-muted-foreground" cx="44" cy="16" r="2.6" opacity=".7"/>
            <circle className="fill-muted-foreground" cx="52" cy="16" r="2.6" opacity=".7"/>
            <circle className="fill-primary" cx="44" cy="48" r="2.6"/>
            <circle className="fill-primary" cx="52" cy="48" r="2.6"/>
        </>
    ),
} satisfies Record<string, ReactNode>
