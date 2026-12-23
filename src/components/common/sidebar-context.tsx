'use client'

import { usePathname } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react'

type SidebarContextValue = {
    /** rail(아이콘만) 접힘 여부. md 미만에서는 의미 없음(모바일 시트 사용) */
    collapsed: boolean
    /** 좁은 PC(xl 미만)에서 펼친 상태 — 본문을 밀지 않고 그 위에 겹쳐 뜬다 */
    overlay: boolean
    /** 접기/펼치기. 넓은 화면에서는 선택을 기억하고, 좁은 PC에서는 겹쳐 띄우기만 한다(기억하지 않는다) */
    toggle: () => void
    /** 겹쳐 뜬 사이드바 닫기(바깥 누름·Esc) */
    close: () => void
}

const SidebarContext = createContext<SidebarContextValue | null>(null)

// localStorage 키: '1'=접힘, '0'=펼침, 없으면 미설정(=펼침). 넓은 화면(xl 이상)에서만 읽고 쓴다
const STORAGE_KEY = 'sidebar:collapsed'
// xl(80rem = 1280px) 이상이면 사이드바가 본문 옆에 선다. 그 미만에서는 펼친 사이드바(240px)가 본문을 밀어
// 목록의 자리가 896px 아래로 내려가 표가 카드로 접힌다(RS-7) — 그래서 좁은 PC에서는 rail만 자리를 차지하고, 펼치면 겹쳐 뜬다
const WIDE_QUERY = '(min-width: 80rem)'

/** 화면 폭 — 서버 그림과 하이드레이션은 「넓음」으로 읽고, 붙은 뒤 이 기기의 값으로 다시 그린다 */
function subscribeWide(notify: () => void) {
    const mql = window.matchMedia(WIDE_QUERY)
    mql.addEventListener('change', notify)
    return () => mql.removeEventListener('change', notify)
}
const getWide = () => window.matchMedia(WIDE_QUERY).matches

/** 접어 둔 선택(이 기기) — 저장소가 막힌 브라우저에서는 이번 방문 동안만 기억한다 */
const pinListeners = new Set<() => void>()
let pinFallback = false
function subscribePinned(notify: () => void) {
    pinListeners.add(notify)
    window.addEventListener('storage', notify)
    return () => {
        pinListeners.delete(notify)
        window.removeEventListener('storage', notify)
    }
}
function getPinned(): boolean {
    try {
        return localStorage.getItem(STORAGE_KEY) === '1'
    } catch {
        return pinFallback
    }
}
function setPinned(next: boolean) {
    pinFallback = next
    try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
    } catch {
        // 막힌 저장소 — 메모리의 값으로 간다
    }
    for (const notify of pinListeners) notify()
}

export function SidebarProvider({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    // 서버 그림과 하이드레이션은 넓은 화면 · 펼침으로 읽고, 붙은 뒤 이 기기의 값으로 다시 그린다(effect에서 state를 맞추지 않는다).
    // 늦게 붙는 소비자(헤더)의 어긋남은 아래 `useSidebar`가 막는다
    const wide = useSyncExternalStore(subscribeWide, getWide, () => true)
    const pinnedCollapsed = useSyncExternalStore(subscribePinned, getPinned, () => false)
    // 겹쳐 뜬 사이드바가 열린 주소 — 다른 화면으로 가면 저절로 닫힌다(값이 지금 주소와 다르면 닫힌 것)
    const [openAt, setOpenAt] = useState<string | null>(null)

    // 폭이 문턱을 넘으면 겹쳐 뜬 사이드바를 닫는다
    useEffect(() => subscribeWide(() => setOpenAt(null)), [])

    const overlay = !wide && openAt === pathname
    const collapsed = wide ? pinnedCollapsed : !overlay

    const close = useCallback(() => setOpenAt(null), [])
    const toggle = useCallback(() => {
        if (wide) {
            setPinned(!getPinned())
        } else {
            setOpenAt((prev) => (prev === pathname ? null : pathname))
        }
    }, [wide, pathname])

    useEffect(() => {
        if (!overlay) return
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenAt(null) }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [overlay])

    return (
        <SidebarContext.Provider value={{ collapsed, overlay, toggle, close }}>
            {children}
        </SidebarContext.Provider>
    )
}

const subscribeNothing = () => () => {}

/**
 * 사이드바 상태를 읽는다. **읽는 쪽이 하이드레이션될 때는 서버 값(넓음 · 펼침)을 준다**(12-24).
 * 헤더는 `<Suspense>`로 늦게 붙는데, 그때 Provider는 이미 이 기기의 값(접힘)으로 바뀌어 있다 — 그 값을 그대로 주면 서버 HTML과 어긋나고,
 * React는 어긋난 속성을 고치지 않아 접기 버튼의 `aria-label` · `aria-pressed`가 틀린 채 남았다(좁은 PC · 접어 둔 넓은 화면).
 * 붙은 직후에 한 번 더 그려 진짜 값을 준다.
 */
export function useSidebar(): SidebarContextValue {
    const ctx = useContext(SidebarContext)
    if (!ctx) throw new Error('useSidebar는 SidebarProvider 내부에서만 사용할 수 있습니다')
    const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false)
    return hydrated ? ctx : { ...ctx, collapsed: false, overlay: false }
}
