'use client'

import type { PersonalMatchSetScore } from '@/types'
import { SetScoreRow } from '@/components/personal-matches/set-score-row'

type SetsSectionProps = {
    score: PersonalMatchSetScore
    isDoubles: boolean
    // 스코어 라벨 우측에 표시할 상대(팀) 이름
    opponentLabel: string
    onUpdate: (field: 'me' | 'opp', val: string) => void
    myAdLabels?: { me: string; partner: string }
    oppAdLabels?: { opponent: string; opponent2: string }
    onMyAd?: (v: 'me' | 'partner' | undefined) => void
    onOppAd?: (v: 'opponent' | 'opponent2' | undefined) => void
}

/**
 * 스코어 입력 영역 — 나/상대 라벨 + 스코어 한 줄(SetScoreRow). 한 게임 = 스코어 하나(0105).
 */
export function SetsSection({
    score, isDoubles, opponentLabel, myAdLabels, oppAdLabels,
    onUpdate, onMyAd, onOppAd,
}: SetsSectionProps) {
    return (
        <div>
            {/* 왼쪽=나(등록유저), 오른쪽=상대 라벨 */}
            <div className="flex items-center gap-2 mb-1">
                <span className="w-10" />
                <span className="w-16 text-center text-caption text-muted-foreground truncate">나</span>
                <span className="w-3" />
                <span className="w-16 text-center text-caption text-muted-foreground truncate">{opponentLabel}</span>
            </div>
            <SetScoreRow
                set={score}
                isDoubles={isDoubles}
                onChange={onUpdate}
                onMyAdChange={onMyAd}
                onOppAdChange={onOppAd}
                myAdLabels={myAdLabels}
                oppAdLabels={oppAdLabels}
            />
        </div>
    )
}
