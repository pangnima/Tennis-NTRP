import { Fragment } from 'react'

import { gamePlayers } from '@/lib/bracket/rounds'
import type { BracketGame, BracketRound, BracketSetup } from '@/lib/bracket/types'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Shared = {
    setup: BracketSetup
    nameOf: (id: string) => string
    /** 강조하는 사람(선수 칩에서 고른 사람) */
    picked: string | null
}

/**
 * 줄마다 독립 grid라 열 폭은 고정값 · fr만 쓴다(`auto`면 줄마다 어긋난다). 조별은 이름표 아래에 조 이름이 한 줄 더 선다.
 * 치수는 360px에서 잰 값이다 — 세 글자 이름 둘(「홍길동 · 김영희」)이 한 줄에 서려면 팀 칸이 95px는 되어야 한다.
 */
const COLS = 'grid-cols-[2.5rem_minmax(0,1fr)_1rem_minmax(0,1fr)]'
const COLS_GROUP = 'grid-cols-[4.5rem_minmax(0,1fr)_1rem_minmax(0,1fr)]'

function Team({ ids, nameOf, picked, right }: Pick<Shared, 'nameOf' | 'picked'> & { ids: readonly string[]; right?: boolean }) {
    return (
        <span className={cn(TYPO.body2, 'min-w-0 break-keep wrap-anywhere', right && 'text-right')}>
            {ids.map((id, i) => (
                <Fragment key={id}>
                    {i > 0 && <span className="text-muted-foreground"> · </span>}
                    <span className={id === picked ? 'font-bold text-selected' : 'font-medium'}>{nameOf(id)}</span>
                </Fragment>
            ))}
        </span>
    )
}

/** 게임 한 줄 — 이름표 │ 팀1 vs 팀2. 가운데의 vs를 두고 두 팀이 마주 본다(이미지 카드와 같은 배치). 복식은 이름 순서가 포 · 백이다 */
function GameLine({ game, label, setup, nameOf, picked }: Shared & { game: BracketGame; label: string }) {
    const mine = picked !== null && gamePlayers(game).includes(picked)
    const grouped = setup.mode === 'group' && game.side !== undefined
    return (
        <li className={cn('grid items-center gap-x-1.5 rounded-md border px-2.5 py-2', grouped ? COLS_GROUP : COLS, mine ? 'border-selected/50 bg-selected/10' : 'border-border')}>
            <span className={cn(TYPO.caption, 'flex min-w-0 flex-col')}>
                <span className="tabular-nums">{label}</span>
                {grouped && <span className="truncate">{setup.sideNames[game.side ?? 0]}</span>}
            </span>
            <Team ids={game.team1} nameOf={nameOf} picked={picked} right />
            <span className={cn(TYPO.caption, 'text-center')}>vs</span>
            <Team ids={game.team2} nameOf={nameOf} picked={picked} />
        </li>
    )
}

type Props = Shared & {
    round: BracketRound
    index: number
    /** 1면 대진 — 라운드가 곧 게임이라 「N라운드」 머리 없이 「N게임」 줄만 선다 */
    single: boolean
}

/** 라운드 하나 — 같은 시간에 도는 게임들과 그 라운드에 쉬는 사람 */
export function BracketRoundBlock({ round, index, single, setup, nameOf, picked }: Props) {
    return (
        <li className="space-y-1.5 print:break-inside-avoid">
            {!single && <h3 className={TYPO.body2Strong}>{index + 1}라운드</h3>}
            <ul className="space-y-1.5">
                {round.games.map((game) => (
                    <GameLine key={`${game.court}-${game.team1.join()}`} game={game} label={single ? `${index + 1}게임` : `${game.court}코트`} setup={setup} nameOf={nameOf} picked={picked} />
                ))}
            </ul>
            {round.resting.length > 0 && (
                <p className={cn(TYPO.caption, 'px-2.5 break-keep wrap-anywhere')}>
                    휴식{' '}
                    {round.resting.map((id, i) => (
                        <Fragment key={id}>
                            {i > 0 && ', '}
                            <span className={id === picked ? 'font-bold text-selected' : undefined}>{nameOf(id)}</span>
                        </Fragment>
                    ))}
                </p>
            )}
        </li>
    )
}
