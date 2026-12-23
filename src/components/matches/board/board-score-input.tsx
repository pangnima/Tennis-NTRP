'use client'

import { useRef, type KeyboardEvent } from 'react'

import { fieldClass } from '@/components/common/field-class'
import { BoardScoreValue } from '@/components/matches/board/board-score-value'
import { scoreEntryDone, type ScorePair } from '@/lib/games/board'

type Side = 't1' | 't2'

type Props = {
    score: ScorePair
    label: string
    onChange: (side: Side, value: string) => void
    readOnly?: boolean
    /** 카드 모드의 좌우 배치 — 칸을 40px로 줄여 양쪽 선수 칸에 폭을 내주고, 높이는 손가락에 맞춰 44px로 키운다 */
    compact?: boolean
    /** 칸에서 Enter — 매칭 보드는 그 줄을 저장한다(RS-10). 없으면 기본 동작(폼 안이면 폼 제출) */
    onEnter?: () => void
    /**
     * 코트 모드(「게임 기록하기」의 매칭 기록 화면) — 팀1 칸은 다 적으면(`scoreEntryDone`) 팀2 칸으로 넘어가고,
     * 팀1 칸의 Enter도 저장이 아니라 팀2 칸으로 간다. 저장은 팀2 칸의 Enter(또는 줄의 [저장])
     */
    court?: boolean
}

/** 표 안의 작은 칸(md 36px) — 칸 규칙 한 모양에 폭·가운데 정렬만 덧붙인다 */
const INPUT = fieldClass({ size: 'md', className: 'w-11 px-0 text-center font-semibold tabular-nums' })
/** 카드 모드(좁은 자리) — 폭은 40px 그대로(양쪽 선수 칸의 몫), 높이만 손가락 누름 영역 44px(lg) */
const INPUT_COMPACT = fieldClass({ size: 'lg', className: 'w-10 px-0 text-center font-semibold tabular-nums' })

/**
 * 스코어 칸 — `[팀1] : [팀2]`. 둘 다 비우면 「예정」 게임이다.
 * **보기 모드도 같은 뼈대**(w-11 숫자 칸 : w-11 숫자 칸, 좁은 자리는 둘 다 w-10)라 콜론은 언제나 칸 한가운데(칸 제목 「스코어」도 가운데),
 * 숫자는 입력 칸이 있던 자리 그대로다 — 모드를 바꿔도, 자릿수가 달라도(`10 : 8`) 움직이지 않는다.
 * 칸에 들어서면 적혀 있던 값을 통째로 고른다(고칠 때 지우지 않고 바로 덮어쓴다). 칸의 표식 `data-score`는 보드가 포커스를 옮길 때 찾는다.
 */
export function BoardScoreInput({ score, label, onChange, readOnly = false, compact = false, onEnter, court = false }: Props) {
    const second = useRef<HTMLInputElement>(null)
    // 읽기 전용 보드의 예정 게임 — 값이 없다는 표시라 보조색 글자
    if (readOnly && score.t1 === '' && score.t2 === '') {
        return <span className="justify-self-center text-body2 text-muted-foreground">예정</span>
    }
    const toSecond = () => second.current?.focus()
    const onKeyDown = (side: Side) => (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
        if (court && side === 't1') {
            e.preventDefault()
            return toSecond()
        }
        if (!onEnter) return
        e.preventDefault()
        onEnter()
    }
    const cell = (side: Side, name: string) => readOnly ? <BoardScoreValue pair={score} side={side} compact={compact} /> : (
        <input
            ref={side === 't2' ? second : undefined} data-score={side}
            inputMode="numeric" autoComplete="off" enterKeyHint={court && side === 't1' ? 'next' : 'done'}
            aria-label={`${label} ${name} 스코어`} value={score[side]} className={compact ? INPUT_COMPACT : INPUT}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={onKeyDown(side)}
            onChange={(e) => {
                onChange(side, e.target.value)
                if (court && side === 't1' && scoreEntryDone(e.target.value)) toSecond()
            }}
        />
    )
    return (
        <div className={compact ? 'flex items-center justify-center gap-1' : 'flex items-center justify-center gap-1.5'}>
            {cell('t1', '팀1')}
            <span aria-hidden className="text-muted-foreground">:</span>
            {cell('t2', '팀2')}
        </div>
    )
}
