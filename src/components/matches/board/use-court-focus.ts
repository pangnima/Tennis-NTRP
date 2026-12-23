'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { MatchBoard } from '@/components/matches/board/use-match-board'
import { isRowDirty, nextRowKey, type BoardRow } from '@/lib/games/board'

/**
 * **코트 모드의 포커스**(12-23) — 「게임 기록하기」의 매칭 기록 화면(`focusNext`)에서만 켠다. 매칭 상세의 보드는 예전 그대로다.
 *   · 열자마자 다음에 적을 게임(`nextRowKey`)으로 스크롤하고 그 줄의 팀1 스코어 칸에 포커스 — 처음 한 번만
 *     (저장할 때마다 화면이 움직이면 방금 적은 것을 확인할 수 없다)
 *   · 팀2 칸의 Enter = 그 줄 저장 + **다음 빈 줄의 팀1 칸으로**. 포커스는 저장을 기다리지 않고 **그 손짓 안에서** 옮긴다 —
 *     기다렸다 옮기면 모바일 브라우저가 키패드를 다시 올려 주지 않는다. 서버가 거절하면 그 줄의 팀2 칸으로 되돌린다.
 *     다음 줄이 없으면 포커스만 놓는다(새 줄을 만들지 않는다)
 * 줄마다 스코어 칸이 두 벌(표 · 카드) 그려져 있어 **보이는 쪽**을 고른다.
 */
export function useCourtFocus(board: MatchBoard, meKey: string | undefined, enabled: boolean) {
    const sectionRef = useRef<HTMLElement>(null)
    const [firstKey] = useState(() => (enabled ? nextRowKey(board.rows, meKey) : null))

    const focusScore = useCallback((rowKey: string, side: 't1' | 't2', scroll = false) => {
        const rowEl = sectionRef.current?.querySelector(`[data-row-key="${CSS.escape(rowKey)}"]`)
        if (!rowEl) return
        if (scroll) rowEl.scrollIntoView({ block: 'center' })
        const inputs = [...rowEl.querySelectorAll<HTMLInputElement>(`input[data-score="${side}"]`)]
        // 스크롤은 위에서 끝냈다 — 포커스가 한 번 더 움직이지 않게
        inputs.find((el) => el.offsetParent !== null)?.focus({ preventScroll: scroll })
    }, [])

    useEffect(() => {
        if (firstKey) focusScore(firstKey, 't1', true)
    }, [firstKey, focusScore])

    /** 스코어 칸의 Enter — 줄의 [저장]이 켜져 있을 때와 같은 조건으로 저장하고(RS-10), 코트 모드면 다음 줄로 넘어간다 */
    function saveOnEnter(row: BoardRow) {
        // 다른 줄이 저장 중이어도 이 줄은 보낸다(12-24) — 앞 게임의 응답을 기다리는 동안의 Enter가 말없이 버려졌다
        if (board.isSaving(row.key) || (row.id && !isRowDirty(board.loaded, row))) return
        const sent = board.saveRow(row, enabled ? () => focusScore(row.key, 't2') : undefined)
        if (!sent || !enabled) return
        const next = nextRowKey(board.rows.filter((r) => r.key !== row.key), meKey)
        if (next) focusScore(next, 't1')
        else if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    }

    return { sectionRef, saveOnEnter }
}
