'use client'

import { Fragment, useState, type ReactNode } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { DataList, type HeadCell } from '@/components/common/data-list'

type Props = {
    head: { cols: string; labels: ReadonlyArray<HeadCell> }
    /** 명단 순서 그대로의 줄 */
    rows: { key: string; node: ReactNode }[]
    /** 접었을 때 숨는 줄의 번호(`foldedRosterIndexes`) — 비면 접지 않는다 */
    hidden: number[]
}

/**
 * 참가자 표 + 긴 명단 접기(RS-15). 숨는 줄이 있으면 표 아래 [N명 더 보기] ↔ [접기] — 내 줄·미정산 줄은 접어도 보인다.
 */
export function MatchRosterFold({ head, rows, hidden }: Props) {
    const [open, setOpen] = useState(false)
    const skip = new Set(open ? [] : hidden)
    return (
        <>
            <DataList head={head} compact table label="참가자 명단">
                {rows.filter((_, i) => !skip.has(i)).map((r) => <Fragment key={r.key}>{r.node}</Fragment>)}
            </DataList>
            {hidden.length > 0 && (
                // 따로 한 줄 — 아래 [+ 비회원 추가]는 누르면 입력 줄로 바뀌어 폭을 다 쓴다
                <div>
                    <ActionButton size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                        {open ? '접기' : `${hidden.length}명 더 보기`}
                    </ActionButton>
                </div>
            )}
        </>
    )
}
