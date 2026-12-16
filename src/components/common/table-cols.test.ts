import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * 표 모드 열 폭의 지킴이(12-16) — **열 최소 폭의 합 + 칸 사이 + 좌우 여백이 표가 시작되는 자리(896px) 안**인가.
 *
 * 목록은 놓인 자리가 896px(`@4xl`) 이상이면 표가 된다. 그런데 열 최소값의 합이 그보다 크면 896~합 사이의 자리(맥 1024px 화면 = 912px)에서
 * 마지막 칸이 상자(`overflow-hidden`) 밖으로 밀려 잘린다. 12-16에 매칭 표가 그랬다(합 940px — 좌우 여백을 빼고 센 주석이 「900px 안」이라 했다).
 * 그래서 사람이 세지 않고 이 테스트가 센다: 컴포넌트 소스의 `@4xl:grid-cols-[…]` 값을 모두 읽어 최소 합을 구한다.
 * `auto`는 금지다(행마다 독립 grid라 칸이 어긋난다 — `data-list.tsx`).
 */
const TABLE_MIN = 896
/** `ROW_GRID`의 `@4xl:gap-x-4` · `ROW_PAD`의 `@4xl:px-5` — 바뀌면 아래 대조가 먼저 깨진다 */
const GAP = 16
const PAD = 20 * 2
const REM = 16

const ROOT = path.resolve(__dirname, '..')

function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const full = path.join(dir, name)
        if (statSync(full).isDirectory()) return sourceFiles(full)
        return name.endsWith('.tsx') ? [full] : []
    })
}

/** 길이 하나의 px — rem·px·0만. 1fr 같은 남는 몫은 최소가 0이다 */
function lengthPx(value: string): number {
    if (value === '0') return 0
    if (/^\d+(\.\d+)?fr$/.test(value)) return 0
    const rem = value.match(/^(\d+(?:\.\d+)?)rem$/)
    if (rem) return Number(rem[1]) * REM
    const px = value.match(/^(\d+(?:\.\d+)?)px$/)
    if (px) return Number(px[1])
    throw new Error(`읽을 수 없는 열 폭: ${value}`)
}

/** 열 하나의 최소 px — `minmax(a,b)`면 a, 아니면 그 길이 */
function trackMinPx(track: string): number {
    const minmax = track.match(/^minmax\(([^,]+),([^)]+)\)$/)
    return lengthPx(minmax ? minmax[1] : track)
}

function tableMinWidth(cols: string): number {
    const tracks = cols.split('_')
    return tracks.reduce((sum, t) => sum + trackMinPx(t), 0) + GAP * (tracks.length - 1) + PAD
}

const DEFINITIONS = sourceFiles(ROOT).flatMap((file) =>
    [...readFileSync(file, 'utf-8').matchAll(/@4xl:grid-cols-\[([^\]]+)\]/g)].map((m) => ({ file: path.relative(ROOT, file), cols: m[1] })),
)

describe('표 모드 열 폭', () => {
    it('밀도 상수가 이 테스트의 계산과 같다(칸 사이 16px · 좌우 20px)', () => {
        const dataList = readFileSync(path.join(ROOT, 'common/data-list.tsx'), 'utf-8')
        expect(dataList).toContain("ROW_PAD = '@4xl:px-5'")
        expect(dataList).toMatch(/ROW_GRID = '[^']*@4xl:gap-x-4/)
    })

    it('표의 열 정의를 찾는다(매칭·경기 결과·참가자 표·글 목록)', () => {
        const files = new Set(DEFINITIONS.map((d) => d.file))
        for (const f of ['matches/match-card.tsx', 'games/game-row.tsx', 'matches/match-member-row.tsx', 'community/post-row.tsx']) expect(files, f).toContain(f)
    })

    it.each(DEFINITIONS)('$file — 최소 합이 896px 안이고 auto가 없다', ({ cols }) => {
        expect(cols).not.toMatch(/\bauto\b/)
        expect(tableMinWidth(cols)).toBeLessThanOrEqual(TABLE_MIN)
    })

    it('매칭 표의 계산 — 열 46.25rem + 칸 사이 7 × 16 + 좌우 40 = 892px(match-card.tsx 주석과 같은 값)', () => {
        const match = DEFINITIONS.find((d) => d.file === 'matches/match-card.tsx')
        expect(match && tableMinWidth(match.cols)).toBe(892)
    })
})
