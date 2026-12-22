'use client'

import { usePathname, useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from 'react'

import { samePageKeyAt } from '@/components/common/navigation-key'
import { useNavigationWatchdog } from '@/components/common/navigation-watchdog'
import { cn } from '@/lib/utils'

/**
 * **누르는 즉시 반응한다**(12-17 — 페이지 이동 지연 개선 2단계). 서버가 다음 화면을 주기 전까지 아무것도 바뀌지 않아
 * 「멈춘 것 같아 여러 번 눌렀다」는 말이 나왔고, 다시 누르면 이동이 처음부터 다시 시작돼 더 느려졌다.
 *
 * - 무엇이 가는 중인지는 링크가 알린다 — `Link`(`app-link.tsx`)가 Next의 `useLinkStatus`를 읽어 `report`로 올린다.
 *   프로그램 이동(`router.push`)은 `useNavigate()`가 같은 자리로 올린다.
 * - 그동안: 화면 맨 위 얇은 진행 막대(`NavigationProgress`) · 하단 탭·사이드바·서랍 메뉴는 **누른 곳으로 강조가 먼저 옮겨 간다**(`useNavPath`).
 * - **가는 중인 링크를 다시 누르면 무시한다** — 같은 이동을 다시 시작하지 않게(창 단위 click 가로채기, React보다 먼저).
 * - **8초(`FALLBACK_MS` — 12-23에 5초에서)가 지나도 닿지 못하면 잠금을 풀고 문서째 다시 연다**(12-17 2차) — `navigation-watchdog.ts`가 pending과
 *   「이동을 시작한 순간」(`Link`의 `onNavigate` · `useNavigate`) 두 곳에 시계를 건다. 막대·잠금은 앱이 산 채로 도는 장치라, 라우터가 응답을 잃으면 영원히 「가는 중」이
 *   되어 아무것도 누를 수 없었다(간헐적 2~18초 먹통). 브라우저의 문서 이동은 앱과 무관하게 늘 동작한다.
 */
type NavigationFeedback = {
    pendingHref: string | null
    report: (href: string, pending: boolean) => void
    /** 클라이언트 이동을 시작한 순간 — 탈출구 시계 ②를 건다(`Link`의 `onNavigate` · `useNavigate`) */
    armNavigation: (href: string, replace: boolean) => void
}

const NavigationFeedbackContext = createContext<NavigationFeedback>({ pendingHref: null, report: () => {}, armNavigation: () => {} })

function samePageKey(href: string): string {
    return samePageKeyAt(href, window.location.origin)
}

export function NavigationFeedbackProvider({ children }: { children: ReactNode }) {
    const [pendingHref, setPendingHref] = useState<string | null>(null)
    const pendingRef = useRef<string | null>(null)

    // ref가 정본(클릭 가로채기가 렌더를 기다리지 않고 읽는다), state는 그리기용 사본
    const report = useCallback((href: string, pending: boolean) => {
        const key = samePageKey(href)
        const next = pending ? key : pendingRef.current === key ? null : pendingRef.current
        pendingRef.current = next
        setPendingHref(next)
    }, [])

    // 탈출구가 잠금을 내릴 때 ref와 state를 함께 비운다
    const release = useCallback(() => {
        pendingRef.current = null
        setPendingHref(null)
    }, [])

    const { armNavigation } = useNavigationWatchdog(pendingHref, pendingRef, release)

    // 가는 중인 링크를 다시 누르면 무시한다 — 같은 이동을 처음부터 다시 시작하지 않게(창 단위, React보다 먼저)
    useEffect(() => {
        const onClick = (event: MouseEvent) => {
            const pending = pendingRef.current
            if (!pending || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
            if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== '_self')) return
            if (samePageKey(anchor.href) !== pending) return
            event.preventDefault()
            event.stopPropagation()
        }
        window.addEventListener('click', onClick, true)
        return () => window.removeEventListener('click', onClick, true)
    }, [])

    const value = useMemo(() => ({ pendingHref, report, armNavigation }), [pendingHref, report, armNavigation])
    return <NavigationFeedbackContext.Provider value={value}>{children}</NavigationFeedbackContext.Provider>
}

export function useNavigationReport() {
    return useContext(NavigationFeedbackContext).report
}

/** 클라이언트 이동을 시작했다고 알린다 — 탈출구 시계 ②(`Link`의 `onNavigate`가 부른다) */
export function useArmNavigation() {
    return useContext(NavigationFeedbackContext).armNavigation
}

/** 메뉴 강조의 기준 경로 — 가는 중이면 그 화면의 경로(검색어 뺀 것), 아니면 지금 경로. 누르는 순간 강조가 옮겨 간다 */
export function useNavPath(): string {
    const pathname = usePathname()
    const { pendingHref } = useContext(NavigationFeedbackContext)
    return pendingHref ? pendingHref.split('?')[0] : pathname
}

/** `href`로 가는 동안 `pending`을 올린다 — 끝나거나 사라지면 내린다(링크·프로그램 이동 공용) */
export function useReportPending(href: string | null, pending: boolean) {
    const report = useNavigationReport()
    useEffect(() => {
        if (!pending || !href) return
        report(href, true)
        return () => report(href, false)
    }, [href, pending, report])
}

/**
 * 프로그램 이동(알림 · 이름 메뉴 · 비밀번호 뒤)도 같은 피드백을 쓴다 — `router.push`를 transition으로 감싸 끝날 때까지 pending이 남는다.
 * 부른 컴포넌트가 이동 중에 사라져도(메뉴가 닫히는 등) 정리 함수가 pending을 내린다.
 */
export function useNavigate() {
    const router = useRouter()
    const arm = useArmNavigation()
    const [isPending, startTransition] = useTransition()
    const [target, setTarget] = useState<string | null>(null)
    useReportPending(target, isPending)
    return useCallback((href: string, options: { replace?: boolean } = {}) => {
        setTarget(href)
        arm(href, options.replace === true)
        startTransition(() => (options.replace ? router.replace(href) : router.push(href)))
    }, [router, arm])
}

/** 빠른 이동은 깜빡이지 않게 — 이만큼 지나도 가는 중이면 막대를 보인다 */
const SHOW_AFTER_MS = 120
/** 도착한 뒤 막대가 끝까지 차며 사라지는 시간 */
const FINISH_MS = 300

/**
 * 화면 맨 위 얇은 진행 막대. 진행률을 알 수 없어 천천히 90%까지 차고(8초, 감속), 도착하면 끝까지 채운 뒤 사라진다.
 * 움직임을 줄인 사람에게는 늘어나는 움직임 없이 막대만 보였다 사라진다. 낭독은 하지 않는다 — 다음 화면의 스켈레톤이 「불러오는 중」을 말한다.
 */
export function NavigationProgress() {
    const { pendingHref } = useContext(NavigationFeedbackContext)
    // 막대가 보이는 중인가 — 가는 중이 SHOW_AFTER_MS를 넘으면 켜고, 도착하면 FINISH_MS 뒤에 끈다(그 사이가 「끝까지 차며 사라짐」)
    const [shown, setShown] = useState(false)
    useEffect(() => {
        const timer = pendingHref
            ? window.setTimeout(() => setShown(true), SHOW_AFTER_MS)
            : window.setTimeout(() => setShown(false), FINISH_MS)
        return () => window.clearTimeout(timer)
    }, [pendingHref])
    const phase = !shown ? 'idle' : pendingHref ? 'running' : 'done'

    return (
        <div
            aria-hidden
            className={cn(
                'pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-primary motion-reduce:transition-none',
                phase === 'idle' && 'scale-x-0 opacity-0',
                phase === 'running' && 'scale-x-90 opacity-100 transition-transform duration-[8000ms] ease-out',
                phase === 'done' && 'scale-x-100 opacity-0 transition-[transform,opacity] duration-300',
            )}
        />
    )
}
