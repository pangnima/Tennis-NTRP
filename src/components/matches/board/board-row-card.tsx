'use client'

import type { ReactNode } from 'react'

import { BoardSeat, BoardSwapButton } from '@/components/matches/board/board-team-slots'
import { TYPO } from '@/lib/design/tokens'
import type { BoardRow, PoolPlayer } from '@/lib/games/board'
import { cn } from '@/lib/utils'

/**
 * 칸 사이 4px — 복식의 선택칸은 390px 화면에서 92px, 360px에서 77px다(12-16 실측 — 양끝 「포」「백」 이름표 16px × 2 + 칸 사이 4px × 2를
 * 내준 값). 세 글자 닉네임 + 성별은 86px쯤이 필요해 360px에서는 조금 말줄임된다 — 다섯 칸 대칭 배치에서 360은 그 폭을 낼 수 없다.
 */
const GRID = 'grid items-center gap-x-1 gap-y-2'
/** 복식은 「포」「백」 이름표가 **양쪽 끝**에 선다 — 두 팀의 줄을 함께 가리키는 글자가 한쪽에만 있으면 오른쪽 팀은 무엇을 가리키는지 찾아 왼쪽까지 눈을 돌려야 한다 */
const DOUBLES = 'grid-cols-[1rem_minmax(0,1fr)_minmax(4rem,auto)_minmax(0,1fr)_1rem]'
const SINGLES = 'grid-cols-[minmax(0,1fr)_minmax(4rem,auto)_minmax(0,1fr)]'
const LABEL = cn(TYPO.label, 'text-center')

type Props = {
    row: BoardRow
    pool: PoolPlayer[]
    /** 「1게임」 — 읽는 말(aria-label)의 머리 */
    label: string
    /** 보기 모드(스코어가 저장된 게임·읽기 전용 보드) */
    view: boolean
    winner: 1 | 2 | null
    /** 가운데 스코어 칸(`BoardScoreInput`의 좁은 판 — 표 모드와 같은 조각) */
    score: ReactNode
    onSlot: (index: number, key: string | null) => void
    onSwap: (team: 1 | 2) => void
    /** 보는 사람의 선수 키 — 보기 모드에서 내 이름을 강조한다 */
    meKey?: string
}

/**
 * 카드 모드(좁은 자리 — 모바일·직접 기록 폼)의 대진 — **팀 1 │ 스코어 │ 팀 2**(좌우). 경기 결과의 한 줄
 * (「나·남자02 vs 남자03·남자04 6:4」)과 같은 방향으로 읽힌다. 예전에는 팀을 위아래로 쌓은 점수판형이라
 * "보통은 좌우로 팀을 가른다"는 피드백을 받았다(11-26).
 *   · 단식: `[선수] 6 : 4 [선수]` 한 줄
 *   · 복식: 팀 안에서 위 = 포핸드 · 아래 = 백핸드 — **양쪽 끝의 「포」「백」 이름표**가 두 팀의 줄을 함께 가리키고,
 *     스코어는 세로 가운데. 자리 바꾸기는 **두 선수 칸 사이의 [⇅]**(바꾸는 두 자리 사이에 있어야 무엇을 바꾸는지 읽힌다 —
 *     팀 이름 옆에 ⇄를 뒀더니 「팀 1 ↔ 팀 2」로 읽혔다, 11-27). 보기 모드에는 그 줄이 없다
 */
export function BoardRowCard({ row, pool, label, view, winner, score, onSlot, onSwap, meKey }: Props) {
    const doubles = row.slots.length === 4
    const seat = (team: 1 | 2, pos: 0 | 1, name: string) => (
        <BoardSeat
            row={row} pool={pool} index={(team - 1) * (row.slots.length / 2) + pos} label={`${label} 팀 ${team} ${name}`}
            onSlot={onSlot} readOnly={view} winner={winner === team} meKey={meKey} compact
        />
    )
    // 두 팀 모두 **왼쪽에서 시작한다**(12-26 오너 결정) — 머리 「팀 1」「팀 2」 · 셀렉트 · 보기 모드의 이름이 같은 시작선에 서고, 가운데 정렬은 스코어뿐이다.
    // (11-27에는 팀 2를 오른쪽 끝에 붙였다 — 셀렉트는 왼쪽에서 시작하는데 머리와 이름만 오른쪽이라 줄이 어긋나 보였다)
    const teamHead = (team: 1 | 2) => <span className={TYPO.label}>팀 {team}</span>
    const swap = (team: 1 | 2) => (
        <span className="flex justify-center"><BoardSwapButton label={label} team={team} onSwap={onSwap} vertical /></span>
    )

    return (
        <div className={cn(GRID, doubles ? DOUBLES : SINGLES, doubles && !view && 'gap-y-0.5')}>
            {doubles && <span />}
            {teamHead(1)}<span className={LABEL}>스코어</span>{teamHead(2)}
            {doubles && <span />}
            {doubles ? (
                <>
                    <span className={LABEL}>포</span>{seat(1, 0, '포핸드(듀스)')}
                    <div className={cn('self-center text-center', view ? 'row-span-2' : 'row-span-3')}>{score}</div>
                    {seat(2, 0, '포핸드(듀스)')}<span className={LABEL}>포</span>
                    {!view && <><span />{swap(1)}{swap(2)}<span /></>}
                    <span className={LABEL}>백</span>{seat(1, 1, '백핸드(애드)')}{seat(2, 1, '백핸드(애드)')}
                    <span className={LABEL}>백</span>
                </>
            ) : (
                <>{seat(1, 0, '선수')}{score}{seat(2, 0, '선수')}</>
            )}
        </div>
    )
}
