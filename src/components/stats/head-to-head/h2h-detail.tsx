import { summarizeHeadToHead, type UnifiedHeadToHeadDetail } from '@/lib/analytics/head-to-head'
import { winRateOf } from '@/lib/stats'
import { OutcomeStrip } from '@/components/common/outcome-cell'
import { H2HOpponentHeader } from '@/components/stats/head-to-head/h2h-opponent-header'
import { H2HAnalysisComment, H2HBreakdownList } from '@/components/stats/head-to-head/h2h-breakdown'
import { H2HMatchRow } from '@/components/stats/head-to-head/h2h-match-row'

function StatBlock({ label, value }: { label: string; value: string | number }) {
    return (
        <div className="text-center">
            <p className="text-h3 font-bold tabular-nums text-foreground">{value}</p>
            <p className="text-body2 text-muted-foreground mt-0.5">{label}</p>
        </div>
    )
}

type Props = {
    detail: UnifiedHeadToHeadDetail
    myName: string
    opponentDisplayName: string
}

/** 상대 한 명의 맞대결 상세 — 헤더 · 승/패 대비 · 세트 · 분석 · 분해 · 최근 5 · 전체 내역 */
export function H2HDetail({ detail, myName, opponentDisplayName }: Props) {
    const commentLines = summarizeHeadToHead(detail, opponentDisplayName)
    const scoreDiff = detail.myScored - detail.myConceded

    return (
        <div className="space-y-4">
            <H2HOpponentHeader name={opponentDisplayName} hand={detail.opponentDominantHand} ntrp={detail.opponentNtrp} />

            <div className="grid grid-cols-3 gap-2 text-center border-b border-border pb-4">
                <div>
                    <p className="text-body2 font-medium text-foreground mb-2 truncate">{myName}</p>
                    <p className="text-h2 font-bold tabular-nums text-foreground">{detail.myWins}</p>
                    <p className="text-body2 text-foreground mt-1">승 ({detail.winRate}%)</p>
                </div>
                <div className="flex flex-col items-center justify-center">
                    <p className="text-caption text-foreground mb-1">총 {detail.totalMatches}게임</p>
                    <p className="text-h4 font-bold text-muted-foreground">vs</p>
                    {detail.draws > 0 && <p className="text-caption text-foreground mt-1">무 {detail.draws}</p>}
                </div>
                <div>
                    <p className="text-body2 font-medium text-foreground mb-2 truncate">{opponentDisplayName}</p>
                    <p className="text-h2 font-bold tabular-nums text-foreground">{detail.myLosses}</p>
                    <p className="text-body2 text-foreground mt-1">승 ({winRateOf(detail.myLosses, detail.myWins) ?? 0}%)</p>
                </div>
            </div>

            <div className="grid grid-cols-3 gap-3 py-1">
                <StatBlock label="득점" value={detail.myScored} />
                <StatBlock label="실점" value={detail.myConceded} />
                <StatBlock label="득실" value={scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff} />
            </div>

            <H2HAnalysisComment lines={commentLines} />
            <H2HBreakdownList detail={detail} />

            {detail.last5.length > 0 && (
                <div className="border-t border-border pt-3 space-y-2">
                    <p className="text-caption text-muted-foreground">최근 {detail.last5.length}게임</p>
                    <OutcomeStrip outcomes={detail.last5} size="sm" />
                </div>
            )}

            {detail.matches.length > 0 && (
                <div className="border-t border-border pt-3 space-y-1.5">
                    <p className="text-caption text-muted-foreground">전체 경기 내역</p>
                    <div className="relative space-y-1 max-h-56 overflow-y-auto">
                        {detail.matches.map((m) => (
                            <H2HMatchRow key={m.id} m={m} myName={myName} opponentDisplayName={opponentDisplayName} />
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
