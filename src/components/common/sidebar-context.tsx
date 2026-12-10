'use client'

import { usePathname } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'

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

export function SidebarProvider({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    // SSR/첫 페인트는 넓은 화면·펼침 기준으로 두고, mount 후 보정해 hydration mismatch를 피한다
    const [wide, setWide] = useState(true)
    const [pinnedCollapsed, setPinnedCollapsed] = useState(false)
    // 겹쳐 뜬 사이드바가 열린 주소 — 다른 화면으로 가면 저절로 닫힌다(값이 지금 주소와 다르면 닫힌 것)
    const [openAt, setOpenAt] = useState<string | null>(null)

    useEffect(() => {
        const mql = window.matchMedia(WIDE_QUERY)
        // mount 직후 1회 보정으로 hydration mismatch를 피하는 의도된 동기 setState
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setWide(mql.matches)
        setPinnedCollapsed(localStorage.getItem(STORAGE_KEY) === '1')
        const onChange = (e: MediaQueryListEvent) => {
            setWide(e.matches)
            setOpenAt(null)
        }
        mql.addEventListener('change', onChange)
        return () => mql.removeEventListener('change', onChange)
    }, [])

    const overlay = !wide && openAt === pathname
    const collapsed = wide ? pinnedCollapsed : !overlay

    const close = useCallback(() => setOpenAt(null), [])
    const toggle = useCallback(() => {
        if (wide) {
            setPinnedCollapsed((prev) => {
                localStorage.setItem(STORAGE_KEY, prev ? '0' : '1')
                return !prev
            })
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

export function useSidebar(): SidebarContextValue {
    const ctx = useContext(SidebarContext)
    if (!ctx) throw new Error('useSidebar는 SidebarProvider 내부에서만 사용할 수 있습니다')
    return ctx
}
