import { ChartColumn, ListChecks, Medal } from 'lucide-react'

import { DataList } from '@/components/common/data-list'
import { ExamplePanel, type ExamplePoint } from '@/components/common/example-panel'
import { GameSessionBlock } from '@/components/games/game-session'
import { HomeStat } from '@/components/home/home-stat'
import { ExampleTierCard } from '@/components/stats/example-tier-card'
import { buildSampleStats } from '@/lib/examples/sample-stats'
import { formatNtrp } from '@/lib/rating/display'

const POINTS: readonly ExamplePoint[] = [
    { icon: ListChecks, name: '전적', text: '게임마다 승패와 승률이 쌓입니다' },
    { icon: Medal, name: '티어', text: '상대의 NTRP와 승패로 오르내립니다' },
    { icon: ChartColumn, name: '통계', text: '라이벌·강약점·코트별 성적이 정리됩니다' },
]

const STAT_PAD = 'max-sm:px-2 max-sm:[&>p:last-child]:text-h3'

/**
 * 기록이 0건인 회원의 홈 — 숫자 셋과 최근 경기가 설 자리를 **예시 패널**이 맡는다. 첫 게임을 기록하면 사라진다.
 * 넓은 화면: 숫자 셋 + 티어·점수 + 묶음 전체 / 좁은 화면: 숫자 셋 + 묶음의 윗부분(창 아래 가장자리에서 잘린다 — 랜딩 타일과 같다).
 * 버튼은 없다: 바로 위의 진입 카드 [게임 기록하기]가 그 일을 한다.
 */
export function HomeExample({ today }: { today: string }) {
    const sample = buildSampleStats(today)
    // 둘째 묶음 = 직접 기록한 단식 세 게임 — 홈에서 처음 해 볼 일과 같은 모양
    const session = sample.sessions[1]

    return (
        <ExamplePanel
            title="첫 게임을 기록하면 홈이 이렇게 채워집니다"
            body="상대와 스코어만 넣으면 됩니다. 상대가 회원이 아니어도 괜찮습니다."
            points={POINTS}
            label="게임 수·승률·NTRP와 최근 경기 묶음의 예시"
            windowClassName="space-y-3 max-lg:max-h-96 max-lg:pb-0"
        >
            {/* 창은 화면보다 좁다 — 좁은 화면에서는 칸의 여백을 줄여 숫자(「2.77」)가 칸 밖으로 나가지 않게 한다 */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <HomeStat label="게임" value={String(sample.summary.games)} className={STAT_PAD} />
                <HomeStat label="승률" value={`${sample.summary.winRate}%`} className={STAT_PAD} />
                <HomeStat label="NTRP" value={formatNtrp(sample.rating.rating, 2)} className={STAT_PAD} />
            </div>
            <ExampleTierCard sample={sample} className="hidden lg:flex" />
            <DataList grouped>
                <GameSessionBlock session={session} viewerId={sample.viewerId} />
            </DataList>
        </ExamplePanel>
    )
}
