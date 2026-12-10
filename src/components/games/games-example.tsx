import { Fragment } from 'react'
import { History, Layers, Pencil } from 'lucide-react'

import { DataList, DataListGroupLabel } from '@/components/common/data-list'
import { ExamplePanel, type ExamplePoint } from '@/components/common/example-panel'
import { GameSessionBlock } from '@/components/games/game-session'
import { formatTally } from '@/lib/design/outcome'
import { buildSampleStats } from '@/lib/examples/sample-stats'
import { groupSessionsByMonth, type GameSession } from '@/lib/games/list'

const POINTS: readonly ExamplePoint[] = [
    { icon: Layers, name: '묶음', text: '같은 자리에서 친 게임이 한 덩어리로 모입니다' },
    { icon: Pencil, name: '스코어 수정', text: '틀린 스코어는 참가자 누구나 고칩니다' },
    { icon: History, name: '수정 기록', text: '누가 언제 무엇을 바꿨는지 남습니다' },
]

/** 실제 목록과 같은 그릇 — 달 이름표의 전적은 그 아래 보이는 묶음만 센다 */
function SessionList({ sessions, viewerId, className }: { sessions: GameSession[]; viewerId: string; className?: string }) {
    return (
        <DataList grouped className={className}>
            {groupSessionsByMonth(sessions, viewerId).map((group) => (
                <Fragment key={group.key}>
                    <DataListGroupLabel count={formatTally(group.tally)}>{group.label}</DataListGroupLabel>
                    {group.sessions.map((s) => <GameSessionBlock key={s.key} session={s} viewerId={viewerId} />)}
                </Fragment>
            ))}
        </DataList>
    )
}

/**
 * 기록이 0건인 회원의 경기 결과 — **예시 패널이 빈 상태를 겸한다**(따로 빈 문구를 두지 않는다. 버튼은 헤더의 것 하나).
 * 넓은 화면: 묶음 둘(매칭에서 친 복식 · 직접 기록한 단식) / 좁은 화면: 직접 기록한 단식 묶음 하나.
 */
export function GamesExample({ today }: { today: string }) {
    const sample = buildSampleStats(today)
    const [match, direct] = sample.sessions

    return (
        <ExamplePanel
            layout="stack"
            title="아직 기록한 경기가 없습니다"
            body="오늘 친 경기를 한 장에 기록해 보세요. 상대가 회원이 아니어도 됩니다."
            points={POINTS}
            label="경기 결과 목록의 예시 — 같은 자리에서 친 게임이 묶음으로 모이고 게임마다 승패와 스코어가 보입니다"
        >
            <SessionList sessions={[direct]} viewerId={sample.viewerId} className="lg:hidden" />
            <SessionList sessions={[match, direct]} viewerId={sample.viewerId} className="hidden lg:block" />
        </ExamplePanel>
    )
}
