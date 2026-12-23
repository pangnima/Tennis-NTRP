'use client'

import { useMemo, useState } from 'react'

import { BracketPlayerChips } from '@/components/bracket/bracket-player-chips'
import { BracketRoundBlock } from '@/components/bracket/bracket-round'
import { BracketShareBar } from '@/components/bracket/bracket-share-bar'
import { ActionButton } from '@/components/common/action-button'
import { Notice } from '@/components/common/notice'
import { rerollSeed } from '@/lib/bracket/build'
import { teamSize } from '@/lib/bracket/players'
import { bracketShape, durationText, summarizeBracket } from '@/lib/bracket/rounds'
import { bracketSubtitle, bracketTitle, fairnessLines, isSingleFile, nameLookup } from '@/lib/bracket/share-text'
import { fillExample } from '@/lib/bracket/edit'
import { setDraft } from '@/lib/bracket/store'
import type { BracketResult as Result, BracketSetup } from '@/lib/bracket/types'
import { CARD_BASE, EMPTY_BLOCK, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = {
    setup: BracketSetup
    result: Result
    /** 작성 화면이면 [다시 뽑기]가 선다 — 링크로 받은 대진표는 보기 전용이다 */
    editable?: boolean
}

/**
 * 대진표 — 머리(모임 이름 · 한 줄 요약) · 내보내기 · 이름 칩 · 라운드. 작성 화면과 보기 전용 화면이 함께 쓴다.
 * 만들 수 없으면(인원이 모자람) 빈 자리에 무엇이 모자란지 말한다 — 눌러도 아무 일이 없으면 고장으로 보인다.
 */
export function BracketResult({ setup, result, editable = false }: Props) {
    const [picked, setPicked] = useState<string | null>(null)
    /** [다시 뽑기]를 눌러도 그대로였던 대진 — 그 대진이 보이는 동안만 한 줄로 알린다 */
    const [stuckAt, setStuckAt] = useState<string | null>(null)
    const summary = useMemo(() => summarizeBracket(result), [result])
    const nameOf = useMemo(() => nameLookup(setup), [setup])
    const shape = useMemo(() => bracketShape(result), [result])
    const empty = result.rounds.length === 0
    // 명단에서 빠진 사람을 고른 채로 두지 않는다
    const active = picked !== null && picked in summary.plays ? picked : null
    const single = isSingleFile(result)
    /** 줄을 읽는 법 — 복식의 이름 순서 · 교류전의 왼쪽과 오른쪽 */
    const legend = [
        teamSize(setup.event) === 2 ? '이름 순서는 포 · 백입니다.' : null,
        setup.mode === 'interclub' ? `왼쪽이 ${setup.sideNames[0]}, 오른쪽이 ${setup.sideNames[1]}입니다.` : null,
    ].filter(Boolean).join(' ')

    function reroll() {
        const next = rerollSeed(setup)
        setStuckAt(next.changed ? null : shape)
        setDraft((prev) => ({ ...prev, seed: next.seed }))
    }

    return (
        <section aria-labelledby="bracket-result-title" className={cn(CARD_BASE, 'space-y-4 p-4 sm:p-5')}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <h2 id="bracket-result-title" className={cn(TYPO.h3, 'break-keep wrap-anywhere')}>{bracketTitle(setup)}</h2>
                    {!empty && <p className={cn(TYPO.body2, 'mt-1 break-keep wrap-anywhere')}>{bracketSubtitle(setup, result)} · {durationText(summary.minutes)}</p>}
                </div>
                {editable && !empty && <ActionButton size="sm" className="print:hidden" onClick={reroll}>다시 뽑기</ActionButton>}
            </div>
            {empty ? (
                <div className={EMPTY_BLOCK}>
                    {setup.players.length === 0 ? (
                        <>
                            <p>명단을 채우면 여기에 대진표가 만들어집니다.</p>
                            {/* 처음 온 사람은 치기 전에 결과부터 본다 — 빈 명단에만 선다(적어 둔 명단을 덮지 않는다) */}
                            {editable && <ActionButton size="sm" className="mt-3" onClick={() => setDraft(fillExample)}>예시로 채워 보기</ActionButton>}
                        </>
                    ) : result.warnings.map((line) => <p key={line}>{line}</p>)}
                </div>
            ) : (
                <>
                    {stuckAt === shape && <p role="status" className={cn(TYPO.caption, 'break-keep')}>이 구성은 다시 뽑아도 같은 대진입니다. 인원 · 방식 · 1인당 게임 수를 바꿔 보세요.</p>}
                    <ul className={cn(TYPO.caption, 'space-y-0.5 break-keep wrap-anywhere')}>
                        {fairnessLines(setup, summary, result).map((line) => <li key={line}>{line}</li>)}
                    </ul>
                    {result.warnings.map((line) => <Notice key={line} variant="inline" tone="spot">{line}</Notice>)}
                    {/* 내보내기 · 이름 칩은 누르는 것이라 종이에는 싣지 않는다(고른 이름의 강조는 찍힌다) */}
                    <div className="space-y-4 print:hidden">
                        <BracketShareBar setup={setup} result={result} />
                        <BracketPlayerChips setup={setup} summary={summary} nameOf={nameOf} picked={active} onPick={setPicked} />
                    </div>
                    {legend && <p className={cn(TYPO.caption, 'break-keep wrap-anywhere')}>{legend}</p>}
                    <ol className={single ? 'space-y-1.5' : 'space-y-4'}>
                        {result.rounds.map((round, index) => (
                            <BracketRoundBlock key={index} round={round} index={index} single={single} setup={setup} nameOf={nameOf} picked={active} />
                        ))}
                    </ol>
                </>
            )}
        </section>
    )
}
