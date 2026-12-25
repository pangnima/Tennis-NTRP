/**
 * **셸의 시트가 열려 있는가** — 하단 탭 가운데(테니스공)의 기록 시트(`RecordTabButton`)와 헤더 아바타의 내 허브(`ProfileHub`).
 *
 * 뒤로가기 가드(`lib/pwa/exit-guard.ts`)가 이 값을 읽는다: 시트가 열린 채 뒤로가기를 누르면
 * 종료 안내 대신 **시트를 먼저 닫는다**(화면은 그대로). 시트를 쥔 컴포넌트는 `useShellSheet`(아래)로 열림을 알리고 닫기를 듣는다.
 *
 * 12-25에 기록 시트 하나만 알던 모듈(`record-sheet.ts`)을 넓혔다 — 시트가 둘이 되어 「열린 것들」을 센다.
 * 두 시트가 함께 열리는 일은 없지만(하나가 화면을 덮는다) 세어 두면 여닫는 순서가 엇갈려도 값이 틀어지지 않는다.
 */
const openSheets = new Set<symbol>()
const closeListeners = new Set<() => void>()

/** 시트를 쥔 쪽이 연다/닫는다고 알린다 — `id`는 그 시트의 표식(컴포넌트마다 하나) */
export function setShellSheetOpen(id: symbol, open: boolean): void {
    if (open) openSheets.add(id)
    else openSheets.delete(id)
}

export function isShellSheetOpen(): boolean {
    return openSheets.size > 0
}

/** 가드가 「시트를 닫아라」고 부를 자리 — 시트를 쥔 컴포넌트가 등록한다 */
export function subscribeShellSheetClose(listener: () => void): () => void {
    closeListeners.add(listener)
    return () => {
        closeListeners.delete(listener)
    }
}

/** 열린 시트를 닫아 달라고 부른다 — 열려 있었으면 true */
export function requestShellSheetClose(): boolean {
    if (openSheets.size === 0) return false
    for (const listener of [...closeListeners]) listener()
    return true
}
