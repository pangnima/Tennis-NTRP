import { type BundleWithPersonal, byPlayedOrderDesc } from '@/lib/analytics/shared'

// ── 최근 폼 ──────────────────────────────────────────────

export type RecentFormResult = {
    last10: ('W' | 'L' | 'D')[]
    currentStreak: { type: 'W' | 'L' | 'D'; length: number } | null
    recentWins: number
    recentLosses: number
    recentDraws: number
}

export function aggregateRecentForm(bundle: BundleWithPersonal, n = 10): RecentFormResult {
    // 최신순(최신=index 0) 정렬 후 최근 N경기 slice — streak은 최신 기준으로 계산.
    // 같은 날 경기의 순서는 `byPlayedOrderDesc`(날짜 → 시각 → 저장 순서 → id) 하나가 정한다 —
    // 예전에는 날짜가 같으면 id(UUID)를 먼저 봐서 그날의 「무 → 패」가 뒤집혔다.
    const all = [...bundle.personalMatches]
        .sort(byPlayedOrderDesc)
        .map((pm): 'W' | 'L' | 'D' => (pm.winner === 'me' ? 'W' : pm.winner === 'opponent' ? 'L' : 'D'))
    const newestFirst = all.slice(0, n)

    const recentWins = newestFirst.filter((o) => o === 'W').length
    const recentLosses = newestFirst.filter((o) => o === 'L').length
    const recentDraws = newestFirst.filter((o) => o === 'D').length

    // currentStreak: 최신 경기(index 0) 기준
    let currentStreak: RecentFormResult['currentStreak'] = null
    if (newestFirst.length > 0) {
        const first = newestFirst[0]
        let len = 1
        // 연속은 **전체**에서 센다 — 최근 N게임으로 자른 뒤에 세면 13연승이 「10연승」에서 멈춘다(12-24)
        for (let i = 1; i < all.length; i++) {
            if (all[i] === first) len++
            else break
        }
        currentStreak = { type: first, length: len }
    }

    // 표시 배열은 과거→최신 (왼쪽=과거, 오른쪽=최신)
    const last10 = [...newestFirst].reverse()

    return { last10, currentStreak, recentWins, recentLosses, recentDraws }
}
