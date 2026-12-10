/**
 * 통계 예시에 보일 카드 고르기 — 풀에서 몇 장을 **시드로** 뽑는다. 시드가 같으면 조합도 같다:
 * 화면은 「회원 + 오늘 날짜」를 시드로 넘겨 하루 동안은 같은 카드, 날이 바뀌면 다른 카드를 보인다
 * (요청마다 뽑으면 서버 액션 뒤 다시 그릴 때마다 카드가 뒤섞인다).
 */
import { mulberry32 } from '@/lib/games/lineup'

/**
 * 풀 — 제목은 실제 카드의 제목과 같다(안 뽑힌 카드는 이 이름으로 한 줄에 적는다). 순서 = 화면 순서.
 * `wide` = 그래프가 있어 좁은 칸에 서면 잘리는 카드(한 줄을 다 쓰거나 반 폭 이상).
 * 「경기 활동」은 풀에 없다 — 어느 폭에서도 가로로 밀어 보는 카드라 누를 수 없는 창에서는 잘린다(이름만 `EXAMPLE_MORE_TITLES`로).
 */
export const EXAMPLE_STAT_CARDS = [
    { key: 'trend', title: '내 승률 추이', wide: true },
    { key: 'rival', title: '라이벌 분석', wide: false },
    { key: 'partner', title: '파트너 케미', wide: false },
    { key: 'diagnosis', title: '강점 · 약점 진단', wide: false },
    { key: 'surface', title: '코트 표면별 성적', wide: false },
    { key: 'rating', title: 'NTRP 추세', wide: true },
] as const

/** 예시로 그리지 않는 통계 카드 가운데 이름으로 알릴 것 — 「이 밖에 …」 줄 끝에 붙는다 */
export const EXAMPLE_MORE_TITLES = ['경기 활동', '1:1 맞대결 비교'] as const

export type ExampleStatCard = (typeof EXAMPLE_STAT_CARDS)[number]
export type ExampleStatCardKey = ExampleStatCard['key']

/** 글자 → 32비트 시드(FNV-1a) */
export function seedOf(text: string): number {
    let h = 0x811c9dc5
    for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i)
        h = Math.imul(h, 0x01000193)
    }
    return h >>> 0
}

export type ExamplePick = {
    /** 넓은 화면에 보일 카드(화면 순서) */
    shown: ExampleStatCard[]
    /** 좁은 화면에 보일 한 장 — `shown` 가운데 먼저 뽑힌 카드 */
    lead: ExampleStatCard
    /** 넓은 화면에서 안 뽑힌 카드 */
    rest: ExampleStatCard[]
}

/** 풀에서 n장(기본 5 — 좁은 카드가 넷뿐이라 그래프 카드가 반드시 하나 이상 든다) */
export function pickExampleCards(seed: number, n = 5): ExamplePick {
    const rng = mulberry32(seed)
    const order = EXAMPLE_STAT_CARDS.map((card) => ({ card, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.card)
    const drawn = order.slice(0, Math.min(Math.max(n, 1), EXAMPLE_STAT_CARDS.length))
    const picked = new Set(drawn.map((c) => c.key))
    return {
        shown: EXAMPLE_STAT_CARDS.filter((c) => picked.has(c.key)),
        lead: drawn[0],
        rest: EXAMPLE_STAT_CARDS.filter((c) => !picked.has(c.key)),
    }
}
