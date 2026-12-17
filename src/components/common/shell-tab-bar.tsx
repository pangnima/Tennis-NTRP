import { MobileTabBar } from '@/components/common/mobile-tab-bar'
import { formatCourt } from '@/lib/matches/court'
import { displayMatchTitle } from '@/lib/matches/title'
import { formatMatchWhen } from '@/lib/matches/when'
import { fetchMyLiveMatch } from '@/lib/queries/matches'

/**
 * 하단 탭의 **「지금 치는 매칭」 한 줄**만 기다리는 조각(12-17 2차 — 셸 스트리밍).
 *
 * 탭 다섯 칸은 매칭을 읽지 않아도 그릴 수 있다 — 공이 「진행 중」으로 부르는지만 이 조회에 달려 있다.
 * 레이아웃이 이것을 기다리는 동안 하단 탭이 없으면 셸이 덜 그려진 것처럼 보이고, 첫 진입에서는 그 시간이
 * 그대로 하얀 화면이었다. 이제 탭은 먼저 서고(`liveMatch=null` — 평소 모습), 매칭이 도착하면 공이 부른다.
 *
 * 「치는 중」의 판정은 `/record`와 같은 함수 하나(`fetchMyLiveMatch` → `pickLiveMatch`)다(12-15 오너 결정).
 */
export async function ShellTabBar({ userId }: { userId: string }) {
    const live = await fetchMyLiveMatch(userId)
    return (
        <MobileTabBar
            userId={userId}
            liveMatch={live
                ? { title: displayMatchTitle(live), when: [formatMatchWhen(live), formatCourt(live.courtName, live.courtNo)].filter(Boolean).join(' · ') }
                : null}
        />
    )
}
