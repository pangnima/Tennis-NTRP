import type { ReactNode } from 'react'

/** 빈 상태 그림의 도형 — 96×64 그리드. 색은 역할 토큰만(회색 선 = `muted-foreground`, 강조 = `primary`) — `empty-art.tsx`가 그린다 */
export const EMPTY_ART_B = {
    'empty-singles': (
        <>
            <rect className="stroke-muted-foreground" x="39" y="8" width="18" height="48" rx="2" strokeWidth="2"/>
            <line className="stroke-muted-foreground" x1="39" y1="32" x2="57" y2="32" strokeWidth="1.6"/>
            <line className="stroke-muted-foreground" x1="39" y1="20" x2="57" y2="20" strokeWidth="1" opacity=".4"/>
            <line className="stroke-muted-foreground" x1="39" y1="44" x2="57" y2="44" strokeWidth="1" opacity=".4"/>
            <line className="stroke-muted-foreground" x1="48" y1="20" x2="48" y2="44" strokeWidth="1" opacity=".4"/>
            <line className="stroke-primary" x1="39" y1="9.3" x2="57" y2="9.3" strokeWidth="2.6"/>
            <line className="stroke-primary" x1="39" y1="54.7" x2="57" y2="54.7" strokeWidth="2.6"/>
            <circle className="fill-muted-foreground" cx="48" cy="15" r="2.6" opacity=".7"/>
            <circle className="fill-primary" cx="48" cy="49" r="2.6"/>
        </>
    ),
    handedness: (
        <>
            <g className="stroke-muted-foreground" transform="rotate(-22 34 36)">
            <ellipse cx="34" cy="27" rx="6.2" ry="8" strokeWidth="2"/>
            <line x1="34" y1="35" x2="34" y2="45" strokeWidth="2"/>
            <line x1="30.6" y1="27" x2="37.4" y2="27" strokeWidth="1" opacity=".6"/>
            <line x1="34" y1="21" x2="34" y2="33" strokeWidth="1" opacity=".6"/>
            </g>
            <g className="stroke-primary" transform="rotate(22 62 36)">
            <ellipse cx="62" cy="27" rx="6.2" ry="8" strokeWidth="2"/>
            <line x1="62" y1="35" x2="62" y2="45" strokeWidth="2"/>
            <line x1="58.6" y1="27" x2="65.4" y2="27" strokeWidth="1" opacity=".6"/>
            <line x1="62" y1="21" x2="62" y2="33" strokeWidth="1" opacity=".6"/>
            </g>
            <text className="fill-muted-foreground" x="20" y="20" fontSize="9" fontFamily="monospace" stroke="none">L</text>
            <text className="fill-primary" x="72" y="20" fontSize="9" fontFamily="monospace" stroke="none">R</text>
        </>
    ),
    ntrp: (
        <>
            <line className="stroke-muted-foreground" x1="10" y1="52" x2="86" y2="52" strokeWidth="1.6" opacity=".4"/>
            <rect className="fill-muted-foreground" x="16" y="40" width="11" height="12" rx="2.5" opacity=".28"/>
            <rect className="fill-muted-foreground" x="33" y="32" width="11" height="20" rx="2.5" opacity=".28"/>
            <rect className="fill-muted-foreground" x="50" y="24" width="11" height="28" rx="2.5" opacity=".28"/>
            <rect className="fill-primary" x="67" y="16" width="11" height="36" rx="2.5"/>
            <path className="fill-primary" d="M72.5 8 l4 6 h-8 z" stroke="none"/>
        </>
    ),
    partner: (
        <>
            <circle className="stroke-muted-foreground" cx="40" cy="32" r="13" strokeWidth="2"/>
            <circle className="stroke-primary" cx="56" cy="32" r="13" strokeWidth="2"/>
        </>
    ),
    'record-empty': (
        <>
            <rect className="stroke-muted-foreground" x="34" y="10" width="28" height="44" rx="2" strokeWidth="1.8" opacity=".6"/>
            <line className="stroke-muted-foreground" x1="34" y1="32" x2="62" y2="32" strokeWidth="1.5" opacity=".5"/>
            <line className="stroke-primary" x1="34" y1="11.5" x2="62" y2="11.5" strokeWidth="2.4"/>
            <line className="stroke-primary" x1="34" y1="52.5" x2="62" y2="52.5" strokeWidth="2.4"/>
            <circle className="stroke-muted-foreground" cx="70" cy="20" r="4.5" strokeWidth="1.6" opacity=".55"/>
            <path className="stroke-primary" d="M70 17.6 v4.8 M67.6 20 h4.8" strokeWidth="1.6"/>
        </>
    ),
    rivals: (
        <>
            <line className="stroke-muted-foreground" x1="48" y1="12" x2="48" y2="52" strokeWidth="1.5" strokeDasharray="3 3.5" opacity=".4"/>
            <circle className="stroke-muted-foreground" cx="30" cy="32" r="12" strokeWidth="2"/>
            <circle className="fill-muted-foreground" cx="30" cy="32" r="3" stroke="none" opacity=".55"/>
            <circle className="stroke-primary" cx="66" cy="32" r="12" strokeWidth="2"/>
            <circle className="fill-primary" cx="66" cy="32" r="3" stroke="none"/>
        </>
    ),
    'win-trend': (
        <>
            <line className="stroke-muted-foreground" x1="10" y1="50" x2="86" y2="50" strokeWidth="1.6" opacity=".45"/>
            <line className="stroke-muted-foreground" x1="10" y1="12" x2="10" y2="50" strokeWidth="1.6" opacity=".3"/>
            <polyline className="stroke-muted-foreground" points="14,40 32,34 50,38 66,26 82,30" strokeWidth="2" strokeDasharray="3.5 3.5" opacity=".5"/>
            <circle className="fill-primary" cx="82" cy="30" r="3.6" stroke="none"/>
        </>
    ),
} satisfies Record<string, ReactNode>
