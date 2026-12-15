/**
 * 홈의 매칭 두 갈래 — 「현재 진행 중인 매칭」과 「다가오는 내 매칭」(12-15 오너 요청).
 *
 * 그 전에는 「다가오는 내 매칭」이 `splitMatchesByEnd`(기준 = 종료 시각)만 써서 **지금 치는 매칭도 예정 목록에 섞여** 나왔다 —
 * 치는 중인 사람에게는 같은 카드가 두 번 보이거나, 기록으로 가는 길이 목록 속 한 줄로 묻혔다.
 *
 * 진행 중 판정은 화면마다 만들지 않는다: `/record`와 하단 기록 시트가 쓰는 **같은 함수**(`pickLiveMatch` — 시작 30분 전 ~
 * 종료 1시간 30분 뒤 · 확정 전)를 그대로 읽는다. 그러면 「기록 시트에는 있는데 홈에는 없는 매칭」이 생기지 않는다.
 * 다가오는 쪽에서는 그 매칭을 빼고(중복 없이), 지금처럼 확정된 매칭(호스트가 결과를 확정한 것)은 넣지 않는다.
 */
import { pickLiveMatch } from '@/lib/games/live'
import { splitMatchesByEnd } from '@/lib/matches/when'

type HomeMatch = {
    id: string
    playedAt: string
    playedTime?: string
    durationMinutes: number
    confirmedAt?: string
}

export function splitHomeMatches<T extends HomeMatch>(mine: T[], now: Date = new Date()): { live: T | null; upcoming: T[] } {
    const live = pickLiveMatch(mine, now)
    const rest = mine.filter((m) => !m.confirmedAt && m.id !== live?.id)
    return { live, upcoming: splitMatchesByEnd(rest, now).upcoming }
}
