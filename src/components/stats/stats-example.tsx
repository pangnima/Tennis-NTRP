import type { ReactNode } from 'react'
import { Activity, Medal, Swords } from 'lucide-react'

import { ExamplePanel, type ExamplePoint } from '@/components/common/example-panel'
import { ExampleTierCard } from '@/components/stats/example-tier-card'
import { PartnerChemistryCard } from '@/components/stats/partner-chemistry-card'
import { PersonalRatingTrendCard } from '@/components/stats/personal-rating-trend-card'
import { RivalAnalysisCard } from '@/components/stats/rival-analysis-card'
import { StrengthWeaknessCard } from '@/components/stats/strength-weakness-card'
import { SurfaceStatsCard } from '@/components/stats/surface-stats-card'
import { WinRateTrendCard } from '@/components/stats/win-rate-trend-card'
import { TYPO } from '@/lib/design/tokens'
import { EXAMPLE_MORE_TITLES, EXAMPLE_STAT_CARDS, pickExampleCards, seedOf, type ExampleStatCardKey } from '@/lib/examples/pick'
import { buildSampleStats, type SampleStats } from '@/lib/examples/sample-stats'
import { cn } from '@/lib/utils'

const POINTS: readonly ExamplePoint[] = [
    { icon: Medal, name: '티어와 점수', text: 'NTRP가 게임마다 움직이고, 티어 안의 위치가 점수로 보입니다' },
    { icon: Swords, name: '상대별 전적', text: '라이벌·파트너·1:1 맞대결로 정리됩니다' },
    { icon: Activity, name: '강점 · 약점', text: '표면·상대 수준·최근 흐름으로 진단합니다' },
]

/** 풀의 카드 — 실제 통계 화면과 같은 컴포넌트에 예시 집계값을 넣는다. 승률 추이는 가로로 밀지 않는 「일간」 탭으로 연다 */
const CARD: Record<ExampleStatCardKey, (s: SampleStats) => ReactNode> = {
    trend: (s) => <WinRateTrendCard years={s.trendYears} defaultMode="daily" />,
    rival: (s) => <RivalAnalysisCard rivals={s.rivals} userMap={s.userMap} today={s.today} />,
    partner: (s) => <PartnerChemistryCard partners={s.chemistry} userMap={s.userMap} />,
    diagnosis: (s) => <StrengthWeaknessCard diagnosis={s.diagnosis} />,
    surface: (s) => <SurfaceStatsCard surfaceStats={s.surfaceStats} />,
    rating: (s) => <PersonalRatingTrendCard points={s.rating.history} provisional={s.rating.provisional} />,
}

/** 「이 밖에 …」 줄 — 예시로 그리지 않은 카드의 이름 */
const titles = (cards: readonly { title: string }[]) => [...cards.map((c) => c.title), ...EXAMPLE_MORE_TITLES].join(' · ')

/**
 * 기록이 0건인 본인의 통계 — 빈 카드 열두 장 대신 **예시 패널**: 티어·점수(언제나) + 풀에서 고른 카드.
 * 넓은 화면은 다섯 장, 좁은 화면은 그 가운데 한 장(`lead`). 고르는 시드는 회원 + 날짜라
 * 하루 동안 같은 조합이고 날이 바뀌면 달라진다. 버튼은 두지 않는다 — 머리 카드의 [게임 기록하기] 하나면 된다.
 */
export function StatsExample({ userId, today }: { userId: string; today: string }) {
    const sample = buildSampleStats(today)
    const { shown, lead, rest } = pickExampleCards(seedOf(`${userId}|${today}`))
    // 첫 그래프 카드가 한 줄을 다 쓰고 나머지 넷이 반씩 선다
    const spanKey = shown.find((c) => c.wide)?.key

    return (
        <div className="space-y-3">
            <ExamplePanel
                layout="stack"
                title="기록이 쌓이면 이런 통계가 나옵니다"
                points={POINTS}
                label={`통계 화면의 예시 — 티어와 점수, ${shown.map((c) => c.title).join(', ')}`}
                windowClassName="space-y-4"
            >
                <ExampleTierCard sample={sample} />
                {/* 칸을 늘여 세운다(`items-start` 금지) — 그래프 카드는 카드의 높이를 채워 그리므로 칸의 높이가 정해져야 그려진다 */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {shown.map((card) => (
                        <div key={card.key} className={cn('min-w-0', card.key !== lead.key && 'hidden lg:block', card.key === spanKey && 'lg:col-span-2')}>
                            {CARD[card.key](sample)}
                        </div>
                    ))}
                </div>
            </ExamplePanel>
            <p className={cn(TYPO.body2Muted, 'break-keep px-1')}>
                <span className="lg:hidden">이 밖에 {titles(EXAMPLE_STAT_CARDS.filter((c) => c.key !== lead.key))} 등이 채워집니다.</span>
                <span className="hidden lg:inline">이 밖에 {titles(rest)} 등이 채워집니다.</span>
            </p>
        </div>
    )
}
