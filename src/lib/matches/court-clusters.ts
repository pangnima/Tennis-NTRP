import { courtKey } from '@/lib/matches/court'

/**
 * 코트명 정리(0103) — 관리자 화면의 **「합칠 만한 묶음」 제안**. 사람들이 쓴 이름이 쌓이면 같은 코트가
 * 「양시숲·양재시민·양재시숲」「올림픽·올공·올림픽공원」처럼 갈린다. 여기서는 묶음을 *제안*만 하고(틀릴 수 있다),
 * 관리자가 체크를 고친 뒤 공식 명칭을 적어 합친다 — 합치는 일은 DB `merge_court_names`.
 */
export type CourtNameUse = { name: string; uses: number }
export type OfficialCourt = { id: string; name: string; uses: number; aliases: { key: string; alias: string }[] }
export type CourtCluster = {
    /** 걸린 공식 코트 — 있으면 「이 공식 코트에 합치기」 */
    court?: OfficialCourt
    /** 공식 명칭 칸의 기본값 — 공식 코트의 이름, 없으면 가장 많이 쓴 이름 */
    official: string
    names: CourtNameUse[]
}

/**
 * 코트명에 흔히 붙는 말 — 묶음을 볼 때는 뗀다(「목동테니스장」≈「목동」, 「서남물 하드」≈「서남물」, 「올림픽공원 3번 코트」≈「올림픽공원」).
 * 숫자는 **코트 번호일 때만** 뗀다 — 영문·하이픈에 붙은 숫자(「E2E-M21」)는 이름의 일부다. 다 떼면 「E2E-M21 …」「E2E-R8」이 모두
 * 「ee-…」가 되어 앞머리 하나로 전부 묶였다(12-15).
 * 표면 · 실내외 낱말은 **이름 끝에 붙었을 때만** 뗀다(12-24) — 어디서나 떼면 「잔디마을」이 「마을」, 「하드락」이 「락」이 되어
 * 「마을회관」 같은 무관한 코트와 묶였다. 꼬리표는 이름 뒤에 붙는다(「서남물 하드」 · 「목동 실내 테니스장」).
 */
const GENERIC = /테니스장|테니스코트|테니스|코트|(?<![a-z0-9-])\d+번?/g
const SURFACE_TAIL = /(?:실내|실외|하드|클레이|인조잔디|잔디)+$/
const HANGUL_ONLY = /^[가-힣]+$/

/** 묶음 판정용 알맹이 — 키에서 흔한 말을 뗀 것. 2자 미만이면(「내코트」「2222」) 무엇과도 묶지 않는다 */
export function courtCore(name: string): string {
    return courtKey(name).replace(GENERIC, '').replace(SURFACE_TAIL, '')
}

function isSubsequence(short: string, long: string): boolean {
    let at = 0
    for (const ch of short) {
        at = long.indexOf(ch, at)
        if (at < 0) return false
        at += 1
    }
    return true
}

function commonPrefix(a: string, b: string): number {
    let n = 0
    while (n < a.length && n < b.length && a[n] === b[n]) n += 1
    return n
}

/**
 * 같은 코트일 법한가 — 알맹이가 같거나 · 한쪽이 다른 쪽을 담거나(「올림픽」⊂「올림픽공원」) ·
 * 첫 글자가 같은 한글 줄임말이거나(「올공」~「올림픽공원」, 「양시숲」~「양재시숲」) · 앞 세 글자(한글)가 같다(「양재시민」~「양재시숲」).
 * 줄임말·앞머리는 **한글일 때만** 본다 — 영문·숫자 앞머리(「E2E-M」)는 꼬리표라 같은 코트라는 뜻이 아니다.
 */
export function relatedCourts(a: string, b: string): boolean {
    const x = courtCore(a)
    const y = courtCore(b)
    if (x.length < 2 || y.length < 2) return false
    if (x === y) return true
    const [short, long] = x.length <= y.length ? [x, y] : [y, x]
    if (long.includes(short)) return true
    if (HANGUL_ONLY.test(short) && short[0] === long[0] && isSubsequence(short, long)) return true
    const prefix = commonPrefix(x, y)
    return prefix >= 3 && HANGUL_ONLY.test(x.slice(0, prefix))
}

const total = (c: CourtCluster) => c.names.reduce((sum, n) => sum + n.uses, 0)
const byUse = (a: CourtNameUse, b: CourtNameUse) => b.uses - a.uses || b.name.length - a.name.length

/**
 * 묶음 제안 — **씨앗 기준**(12-15): ① 공식 코트가 먼저 씨앗이다(많이 쓴 코트부터) — 그 이름·별칭과 **직접** 비슷한 이름을 가져간다
 * ② 남은 이름은 많이 쓴 것부터 씨앗이 되어, 씨앗과 **직접** 비슷한 남은 이름만 가져간다(새 공식 코트 제안은 이름이 둘 이상일 때만).
 * **건너 잇지 않는다** — 예전에는 이어진 덩어리를 통째로 묶어(A~B~C) 흔한 앞머리(「E2E-…」) 하나로 수십 개가 한 묶음이 됐다.
 * 그래서 「양시숲」~「양재시숲」~「양재시민」처럼 씨앗과 직접 닮지 않은 이름은 빠진다(화면의 「모든 이름」에서 직접 고른다 — 틀린 제안보다 낫다).
 * 한 이름은 한 묶음에만. 이미 어떤 공식 코트의 이름·별칭인 이름은 제안하지 않는다(그 코트에 이미 묶였다). 많이 쓴 묶음부터.
 */
export function suggestCourtClusters(names: ReadonlyArray<CourtNameUse>, courts: ReadonlyArray<OfficialCourt>): CourtCluster[] {
    const bound = new Set(courts.flatMap((c) => [courtKey(c.name), ...c.aliases.map((a) => a.key)]))
    let rest = names.filter((n) => !bound.has(courtKey(n.name))).sort(byUse)
    const take = (related: (name: string) => boolean): CourtNameUse[] => {
        const hit = rest.filter((n) => related(n.name))
        rest = rest.filter((n) => !hit.includes(n))
        return hit
    }

    const clusters: CourtCluster[] = []
    for (const court of [...courts].sort((a, b) => b.uses - a.uses)) {
        const labels = [court.name, ...court.aliases.map((a) => a.alias)]
        const hit = take((name) => labels.some((label) => relatedCourts(name, label)))
        if (hit.length > 0) clusters.push({ court, official: court.name, names: hit })
    }
    while (rest.length > 0) {
        const [seed] = rest
        rest = rest.slice(1)
        const hit = take((name) => relatedCourts(seed.name, name))
        if (hit.length > 0) clusters.push({ official: seed.name, names: [seed, ...hit] })
    }
    return clusters
        .map((c) => ({ ...c, names: [...c.names].sort(byUse) }))
        .sort((a, b) => total(b) - total(a))
}
