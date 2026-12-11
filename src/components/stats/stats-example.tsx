import type { ReactNode } from 'react'
import { Activity, Medal, Swords } from 'lucide-react'

import { ExamplePanel, type ExamplePoint } from '@/components/common/example-panel'
import { ExampleTierCard } from '@/components/stats/example-tier-card'
import { PartnerChemistryCard } from '@/components/stats/partner-chemistry-card'
import { PersonalRatingTrendCard } from '@/components/stats/personal-rating-trend-card'
import { RivalAnalysisCard } from '@/components/stats/rival-analysis-card'
import { StrengthWeaknessCard } from '@/components/stats/strength-weakness-card'
import { SurfaceStatsCard } from '@/components/stats/surface-stats-card'
import { TYPO } from '@/lib/design/tokens'
import { buildSampleStats, type SampleStats } from '@/lib/examples/sample-stats'
import { cn } from '@/lib/utils'

const POINTS: readonly ExamplePoint[] = [
    { icon: Medal, name: '티어와 점수', text: 'NTRP가 게임마다 움직이고, 티어의 단계와 점수로 지금 위치가 보입니다' },
    { icon: Swords, name: '상대별 전적', text: '라이벌·파트너·1:1 맞대결로 정리됩니다' },
    { icon: Activity, name: '강점 · 약점', text: '표면·상대 수준·최근 흐름으로 진단합니다' },
]

/**
 * 예시로 그리는 카드 — 실제 통계 화면과 같은 컴포넌트에 예시 집계값을 넣는다. 제목은 실제 카드의 제목과 같다.
 * 첫 장(NTRP 추세)은 그래프라 한 줄을 다 쓰고, 좁은 화면에는 이 한 장만 보인다. 나머지 넷은 넓은 화면에서 반씩 선다.
 */
const CARDS: readonly { key: string; title: string; render: (s: SampleStats) => ReactNode }[] = [
    { key: 'rating', title: 'NTRP 추세', render: (s) => <PersonalRatingTrendCard points={s.rating.history} provisional={s.rating.provisional} /> },
    { key: 'rival', title: '라이벌 분석', render: (s) => <RivalAnalysisCard rivals={s.rivals} userMap={s.userMap} today={s.today} /> },
    { key: 'partner', title: '파트너 케미', render: (s) => <PartnerChemistryCard partners={s.chemistry} userMap={s.userMap} /> },
    { key: 'diagnosis', title: '강점 · 약점 진단', render: (s) => <StrengthWeaknessCard diagnosis={s.diagnosis} /> },
    { key: 'surface', title: '코트 표면별 성적', render: (s) => <SurfaceStatsCard surfaceStats={s.surfaceStats} /> },
]

/**
 * 예시로 그리지 않고 이름만 알리는 카드 — 「이 밖에 …」 줄.
 * 「경기 활동」은 어느 폭에서도 가로로 밀어 보는 카드라 누를 수 없는 창에서는 잘린다.
 */
const MORE_TITLES = ['내 승률 추이', '경기 활동', '1:1 맞대결 비교']

const more = (titles: readonly string[]) => titles.join(' · ')

/**
 * 기록이 0건인 본인의 통계 — 빈 카드 열두 장 대신 **예시 패널**: 티어·점수 + 카드 다섯 장(좁은 화면은 첫 장만).
 * 버튼은 두지 않는다 — 머리 카드의 [게임 기록하기] 하나면 된다.
 */
export function StatsExample({ today }: { today: string }) {
    const sample = buildSampleStats(today)

    return (
        <div className="space-y-3">
            <ExamplePanel
                layout="stack"
                title="기록이 쌓이면 이런 통계가 나옵니다"
                points={POINTS}
                label={`통계 화면의 예시 — 티어와 점수, ${CARDS.map((c) => c.title).join(', ')}`}
                windowClassName="space-y-4"
            >
                <ExampleTierCard sample={sample} />
                {/* 칸을 늘여 세운다(`items-start` 금지) — 그래프 카드는 카드의 높이를 채워 그리므로 칸의 높이가 정해져야 그려진다 */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {CARDS.map((card, i) => (
                        <div key={card.key} className={cn('min-w-0', i === 0 ? 'lg:col-span-2' : 'hidden lg:block')}>
                            {card.render(sample)}
                        </div>
                    ))}
                </div>
            </ExamplePanel>
            <p className={cn(TYPO.body2Muted, 'break-keep px-1')}>
                <span className="lg:hidden">이 밖에 {more([...CARDS.slice(1).map((c) => c.title), ...MORE_TITLES])} 등이 채워집니다.</span>
                <span className="hidden lg:inline">이 밖에 {more(MORE_TITLES)} 등이 채워집니다.</span>
            </p>
        </div>
    )
}
