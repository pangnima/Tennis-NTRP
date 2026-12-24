'use client'

import { useState, useSyncExternalStore } from 'react'

import { Link } from '@/components/common/app-link'
import { useNavigate } from '@/components/common/navigation-feedback'
import { Notice } from '@/components/common/notice'
import { BracketImportCard } from '@/components/matches/bracket-import/bracket-import-card'
import { BracketImportRetry } from '@/components/matches/bracket-import/bracket-import-retry'
import { MatchForm } from '@/components/matches/match-form'
import type { MatchFormValues } from '@/components/matches/use-match-form'
import { importBracketAction } from '@/lib/actions/bracket-import'
import type { MatchInput } from '@/lib/actions/matches'
import type { Handoff } from '@/lib/bracket/handoff'
import { clearHandoff, getHandoff, getServerHandoff, subscribeHandoff } from '@/lib/bracket/handoff-store'
import { ntrpText, parseNtrpText } from '@/lib/bracket/text'
import { EMPTY_BLOCK, NOTICE_LINK } from '@/lib/design/tokens'
import { reachable } from '@/lib/feedback/reachable'
import {
    IMPORT_FILL_NTRP, importBlockers, importDefaults, importMatchType, importTypeOptions, planImport, suggestMe, type ImportChoice, type ImportPlan,
} from '@/lib/matches/bracket-import'
import { MATCH_NEW_PATH } from '@/lib/nav-items'
import type { MatchType } from '@/types'

type Props = {
    viewerId: string
    /** 「명단에서 나」를 제안할 재료 — 내 실명 · 닉네임 */
    me: { name: string | null; nickname: string | null }
    /** 보통의 매칭 만들기와 같은 처음 값 — 가져온 것이 그 위에 덮인다 */
    initial: MatchFormValues
    recentCourtNames: string[]
}

/**
 * 대진표에서 가져오는 매칭 만들기(`/matches/new?from=bracket`) — 작성기가 이 기기의 저장소에 둔 꾸러미를 읽어 폼을 채운다.
 * 서버 그림과 첫 그림은 저장소를 모른다(「불러오는 중」) — 붙은 뒤에 읽는다. 꾸러미가 없으면(30분이 지남 · 다른 기기 · 이미 씀)
 * 한 줄로 말하고 보통의 폼을 그린다.
 */
export function BracketImportForm(props: Props) {
    const handoff = useSyncExternalStore(subscribeHandoff, getHandoff, getServerHandoff)
    if (handoff === undefined) return <p className={EMPTY_BLOCK}>대진표를 불러오는 중...</p>
    if (handoff) return <ImportingForm handoff={handoff} {...props} />
    return (
        <div className="space-y-5">
            <Notice tone="muted" title="가져올 대진표가 없습니다">
                넘긴 지 30분이 지났거나 다른 기기 · 브라우저에서 열었습니다. <Link href="/bracket" className={NOTICE_LINK}>대진표 만들기</Link>에서 다시 넘기거나, 아래에서 매칭을 새로 만들 수 있습니다.
            </Notice>
            <MatchForm viewerId={props.viewerId} initial={props.initial} recentCourtNames={props.recentCourtNames} />
        </div>
    )
}

function ImportingForm({ handoff, viewerId, me, initial, recentCourtNames }: Props & { handoff: Handoff }) {
    const navigate = useNavigate()
    const [meId, setMeId] = useState<string | null>(() => suggestMe(handoff.setup, me))
    const [fill, setFill] = useState(ntrpText(IMPORT_FILL_NTRP))
    const [withGames, setWithGames] = useState(true)
    const [stuck, setStuck] = useState<{ matchId: string; plan: ImportPlan; error: string } | null>(null)
    // 폼의 처음 값은 한 번만 만든다 — 「나」를 바꿔도 적던 칸을 덮지 않는다
    const [start] = useState<MatchFormValues>(() => ({ ...initial, ...importDefaults(handoff, suggestMe(handoff.setup, me)) }))

    const choiceFor = (matchType: MatchType): ImportChoice => ({ meId, fillNtrp: parseNtrpText(fill) ?? Number.NaN, withGames, matchType })

    async function afterCreate(matchId: string, input: MatchInput): Promise<'go' | 'stay'> {
        const plan = planImport(handoff, choiceFor(input.matchType))
        // 매칭이 생겼다 — 저장소의 꾸러미는 여기서 지운다(이 화면을 다시 열어 같은 매칭을 또 만들지 않게). 다시 넣을 계획은 이 화면이 쥔다
        clearHandoff()
        const result = await reachable(() => importBracketAction(matchId, plan))
        if (!result.error) return 'go'
        setStuck({ matchId, plan, error: result.error })
        return 'stay'
    }

    function cancel() {
        clearHandoff()
        navigate(MATCH_NEW_PATH, { replace: true })
    }

    if (stuck) return <BracketImportRetry matchId={stuck.matchId} plan={stuck.plan} error={stuck.error} />
    return (
        <MatchForm
            viewerId={viewerId} initial={start} recentCourtNames={recentCourtNames}
            importing={{
                top: ({ capacity, setCapacity }) => (
                    <BracketImportCard
                        handoff={handoff} meId={meId} fill={fill} onFillChange={setFill}
                        withGames={withGames} onWithGamesChange={setWithGames} onCancel={cancel}
                        blockers={importBlockers(handoff, choiceFor(importMatchType(handoff.setup)))}
                        onMeChange={(id) => {
                            // 정원은 **지금 값이 가져온 기본값일 때만** 따라간다(직접 고친 값은 둔다 — 종목을 바꿀 때와 같은 규칙)
                            if (capacity === importDefaults(handoff, meId).capacity) setCapacity(importDefaults(handoff, id).capacity)
                            setMeId(id)
                        }}
                    />
                ),
                typeOptions: importTypeOptions(handoff.setup),
                check: (input) => importBlockers(handoff, choiceFor(input.matchType))[0] ?? null,
                afterCreate,
            }}
        />
    )
}
