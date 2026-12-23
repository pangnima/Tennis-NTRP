'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { DataList } from '@/components/common/data-list'
import { FormActions } from '@/components/common/form-actions'
import { AutoLineupPanel } from '@/components/matches/board/auto-lineup-panel'
import { boardHead, BoardRow } from '@/components/matches/board/board-row'
import { BoardRowActions } from '@/components/matches/board/board-row-actions'
import { BoardEmptyState, BoardTools } from '@/components/matches/board/board-tools'
import { MatchConfirmBar } from '@/components/matches/board/match-confirm-bar'
import { useCourtFocus } from '@/components/matches/board/use-court-focus'
import { useMatchBoard } from '@/components/matches/board/use-match-board'
import { addMatchGuestAction } from '@/lib/actions/matches'
import { reachable } from '@/lib/feedback/reachable'
import type { PoolPlayer } from '@/lib/games/board'
import { countMine, isPlanned } from '@/lib/games/board'
import { TYPO } from '@/lib/design/tokens'
import type { ConfirmGuide } from '@/lib/matches/when'
import { cn } from '@/lib/utils'
import type { Game, MatchType } from '@/types'

type Props = {
    matchId: string
    matchType: MatchType
    durationMinutes: number
    games: Game[]
    /** 매칭 명단 — 대진에 넣을 수 있는 사람(회원(탈퇴 제외) + 명단의 비회원, 0108) */
    roster: PoolPlayer[]
    /** 확정된 매칭·참가자가 아닌 사람 — 같은 보드를 보기 모드로만(버튼·자동 대진표·저장 없음) */
    readOnly?: boolean
    /** 보는 사람의 선수 키(회원 = userId, 초대 화면의 비회원 = `guest:이름`) — 내 게임 줄을 강조하고 「내 게임 N」을 센다 */
    meKey?: string
    /**
     * **코트 모드** — 「게임 기록하기」의 매칭 기록 화면. 열자마자 다음에 적을 게임(`nextRowKey`)으로 스크롤해 팀1 스코어 칸에 포커스하고,
     * 스코어 칸이 팀1 → 팀2 → (Enter) 저장 → 다음 빈 줄로 이어진다(`useCourtFocus`). 매칭 상세는 넘기지 않는다
     */
    focusNext?: boolean
    /**
     * 보드 아래 「기록 마무리」 줄(`MatchConfirmBar`, 12-17) — 참가 회원 · 확정 전 · 스코어가 있을 때(또는 자동 확정 시각이 지났을 때)만 온다.
     * 보드 안에 두는 까닭은 하나 — 저장하지 않은 변경(`changes`)이 있으면 [최종 확정]을 막아야 한다. `after` = 확정한 뒤 갈 곳
     */
    confirm?: { guide: ConfirmGuide; after?: string } | null
}

/**
 * 매칭의 게임 보드 — **대진과 스코어를 한 장에서**. [자동 대진표]로 선수를 배치하고, 자리를 손으로 바꾸고,
 * 스코어만 넣는다. 스코어가 없는 게임은 「예정」이라 전적·통계에 들어가지 않는다.
 * 저장은 **게임마다**(줄의 [저장]) 또는 **한 번에**(아래 [모두 저장 (N)] — 바뀐 게임 전부). 스코어가 저장된 게임은 글자로 보이고
 * [수정]을 누르면 같은 자리에서 다시 입력 칸이 열린다(매칭 게임은 상세 수정 화면이 없다).
 * 참가자 누구나 고친다(기다리는 단계가 없다). 다른 참가자가 먼저 고친 게임은 저장 때 알려 준다.
 * 확정된 매칭·비참가자·초대 화면에는 **읽기 전용**으로 — 스코어를 한가운데 둔 대칭형 표, 복식은 고치는 보드와 같은 「포핸드 │ 백핸드」 칸(`boardHead(…, true)`).
 * 내가 든 게임은 줄 배경과 이름으로 강조하고 제목 옆에 「내 게임 N」을 적는다.
 */
export function MatchGameBoard({ matchId, matchType, durationMinutes, games, roster, readOnly = false, meKey, focusNext = false, confirm }: Props) {
    const board = useMatchBoard({ matchId, matchType, games, roster })
    // 코트 모드(`focusNext`)의 스크롤 · 포커스 · Enter 흐름 — 매칭 상세에서는 Enter = 그 줄 저장뿐이다
    const { sectionRef, saveOnEnter } = useCourtFocus(board, meKey, focusNext)
    // 자동 대진표 패널은 처음엔 닫혀 있다 — 열고 닫는 것은 [자동 대진표]와 패널의 [닫기]
    const [panel, setPanel] = useState(false)
    const router = useRouter()
    /** 패널을 열 때 최신 게임을 받는다 — 낡은 보드에서 대진을 다시 짜면 그사이 남이 스코어를 넣은 「예정」 게임까지 바꿔 버린다 */
    const togglePanel = () => {
        if (!panel) router.refresh()
        setPanel(!panel)
    }
    // 새 대진의 후보는 **명단에 있는 사람만** — 내보낸 회원·뺀 비회원은 이미 든 게임에만 남는다
    const rosterKeys = new Set(roster.map((m) => m.key))
    const lineupPool = board.pool.filter((p) => rosterKeys.has(p.key))
    const mine = countMine(board.rows, meKey)

    /** 보드의 [+ 비회원]도 참가자 표와 같은 문 — 명단에 넣고 새로 그린다(넣는 곳은 명단 하나) */
    async function addGuest(guest: PoolPlayer): Promise<string | null> {
        // 끊긴 연결이 예외로 올라가면 화면째 오류 화면이 되어 보드에 적던 스코어가 사라진다
        const result = await reachable(() => addMatchGuestAction(matchId, { name: guest.name, ntrp: guest.ntrp ?? 0, gender: guest.gender, hand: guest.hand }))
        if (result.error) return result.error
        return null
    }

    return (
        <section ref={sectionRef} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-3">
                    <h2 className={TYPO.h3}>게임 {board.rows.length}</h2>
                    {mine > 0 && <span className={cn(TYPO.body2, 'tabular-nums')}>내 게임 {mine}</span>}
                </div>
                {!readOnly && <BoardTools panel={panel} onTogglePanel={togglePanel} onAddRow={board.addRow} />}
            </div>

            {panel && (
                <AutoLineupPanel
                    pool={lineupPool}
                    matchType={matchType}
                    durationMinutes={durationMinutes}
                    hasScored={board.rows.some((r) => !isPlanned(r))}
                    onApply={board.applyLineup}
                    onAddGuest={addGuest}
                    onClose={() => setPanel(false)}
                />
            )}

            {board.rows.length === 0 ? (
                !panel && <BoardEmptyState />
            ) : (
                <DataList head={boardHead(matchType !== 'singles', readOnly)}>
                    {board.rows.map((row, i) => (
                        <BoardRow
                            key={row.key} row={row} index={i} board={board} readOnly={readOnly} meKey={meKey}
                            // 스코어 칸의 Enter = 그 줄 [저장] — 버튼이 켜져 있을 때와 같은 조건(RS-10)
                            onScoreEnter={readOnly ? undefined : () => saveOnEnter(row)} court={focusNext && !readOnly}
                            actions={readOnly ? null : <BoardRowActions row={row} label={`${i + 1}게임`} board={board} />}
                        />
                    ))}
                </DataList>
            )}

            {board.error && <p role="alert" className={cn(TYPO.body2, 'text-destructive break-keep')}>{board.error}</p>}
            {board.changes > 0 && (
                <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
                    <span className={TYPO.body2Muted}>저장하지 않은 변경 {board.changes}건</span>
                    <div className="w-full sm:w-auto">
                        <FormActions
                            submitLabel={`모두 저장 (${board.changes})`} cancelLabel="되돌리기" onSubmit={board.saveAll} onCancel={board.reset}
                            isPending={board.saving.has('all')} disabled={board.busy}
                        />
                    </div>
                </div>
            )}
            {confirm && !readOnly && (
                <MatchConfirmBar matchId={matchId} guide={confirm.guide} unsaved={board.changes} busy={board.busy} after={confirm.after} />
            )}
        </section>
    )
}
