/**
 * 기록 시트가 열려 있는가 — 하단 탭 가운데(테니스공)가 올리는 시트 하나뿐이라(`RecordTabButton`) 모듈 하나에 담는다.
 *
 * 뒤로가기 가드(`lib/pwa/exit-guard.ts`)가 이 값을 읽는다: 시트가 열린 채 뒤로가기를 누르면
 * 종료 안내 대신 **시트를 먼저 닫는다**(화면은 그대로). 시트를 여닫는 쪽은 `record-tab.tsx` 하나다.
 */
let open = false
const closeListeners = new Set<() => void>()

/** 시트를 여는 쪽(`RecordTabButton`)이 연다/닫는다고 알린다 */
export function setRecordSheetOpen(next: boolean): void {
    open = next
}

export function isRecordSheetOpen(): boolean {
    return open
}

/** 가드가 「시트를 닫아라」고 부를 자리 — 시트를 쥔 컴포넌트가 등록한다 */
export function subscribeRecordSheetClose(listener: () => void): () => void {
    closeListeners.add(listener)
    return () => {
        closeListeners.delete(listener)
    }
}

/** 시트를 닫아 달라고 부른다 — 열려 있었으면 true */
export function requestRecordSheetClose(): boolean {
    if (!open) return false
    for (const listener of [...closeListeners]) listener()
    return true
}
