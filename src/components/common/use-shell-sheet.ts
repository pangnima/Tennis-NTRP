'use client'

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

import { setShellSheetOpen, subscribeShellSheetClose } from '@/lib/pwa/shell-sheet'

/**
 * 셸의 시트(기록 시트 · 내 허브)가 **열려 있음을 알리고, 닫으라는 부름을 듣는다** — 뒤로가기 가드(`ExitBackGuard`)가
 * 시트가 열린 채의 뒤로가기를 종료 안내가 아니라 「시트 닫기」로 받게 한다(`lib/pwa/shell-sheet.ts`).
 * 시트를 쥔 컴포넌트가 제 `open` 상태와 그 setter를 그대로 넘긴다.
 */
export function useShellSheet(open: boolean, setOpen: Dispatch<SetStateAction<boolean>>): void {
    // 시트마다 표식 하나 — 컴포넌트가 사는 동안 같은 값이다
    const [id] = useState(() => Symbol('shell-sheet'))
    useEffect(() => {
        setShellSheetOpen(id, open)
        return () => setShellSheetOpen(id, false)
    }, [id, open])
    useEffect(() => subscribeShellSheetClose(() => setOpen(false)), [setOpen])
}
