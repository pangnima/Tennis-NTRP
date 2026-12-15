'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import { standaloneNow } from '@/lib/pwa/display'
import {
    EXIT_ARM_MS,
    EXIT_HINT,
    hasExitGuard,
    isGuardDevice,
    isTabRootPath,
    nextExitAction,
    withExitGuard,
} from '@/lib/pwa/exit-guard'
import { isRecordSheetOpen, requestRecordSheetClose } from '@/lib/pwa/record-sheet'

/**
 * 모바일 메인 탭 뿌리에서 뒤로가기 두 번으로 나가기 (12-15) — 규칙은 `lib/pwa/exit-guard.ts`.
 *
 * 히스토리에 **가드 칸 하나**를 얹어 둔다: 탭의 뿌리(`/home`·`/matches`·`/community`·`/profile/<내 id>`)에 서 있고
 * 그런 칸이 없으면 같은 주소를 한 칸 쌓는다. 뒤로가기는 그 칸을 먹고 같은 화면으로 돌아오므로 앱이 닫히지 않고,
 * 그때 우리가 칸을 다시 얹으며 「한 번 더 누르면 종료됩니다」를 2초 띄운다. 2초 안에 또 누르면
 * 칸을 세우지 않고 `history.back()`으로 실제로 나간다(홈 화면 앱이면 앱이 닫힌다).
 *
 * Next.js와의 약속 둘:
 *  - 우리 칸의 상태는 **지금 칸의 상태를 그대로 복사**해 표식만 더한다(`withExitGuard`). `__NA`가 빠지면
 *    그 칸으로 뒤로왔을 때 Next가 모르는 자리로 보고 문서를 새로고침한다(`handlePopState`).
 *  - 탭 전환은 `replace`라 우리 칸을 덮어쓴다(`MobileTabBar`) — 그래서 주소가 바뀔 때마다 표식을 다시 확인해
 *    없으면 새로 얹는다. 상세 화면에서는 얹지 않고, 그 화면에서 뒤로가기는 한 번에 돌아간다.
 *
 * popstate는 다시 그리기 전에 오므로 지금 화면은 `usePathname`이 아니라 ref로 읽는다. 주소가 이미 우리 자리가
 * 아니면(탭 전환 직후 등) 아무것도 하지 않는다 — 화면이 곧 바뀔 참이기 때문이다.
 */
export function ExitBackGuard({ userId }: { userId: string }) {
    const pathname = usePathname()
    const [hintKey, setHintKey] = useState(0)
    const hintTimer = useRef<number | null>(null)
    const guard = useRef<GuardMemory>({ pathname, href: '', armedAt: 0, leavingUntil: 0, spare: null })

    /** 토스트 — 2초. 두 번째로 부르면 노드를 새로 그려 화면 읽기 프로그램이 다시 읽게 한다 */
    const showHint = useCallback(() => {
        setHintKey((key) => key + 1)
        if (hintTimer.current) window.clearTimeout(hintTimer.current)
        hintTimer.current = window.setTimeout(() => {
            hintTimer.current = null
            setHintKey(0)
        }, EXIT_ARM_MS)
    }, [])

    /**
     * 먹힌 가드 칸을 같은 주소에 다시 얹는다. 주소는 이미 우리 자리(리스너에서 확인)라 넘기지 않는다 —
     * 주소를 넘기면 Next가 라우터를 그리로 되돌리며(`restore`) 다시 그린다.
     */
    const restoreGuard = useCallback(() => {
        const memory = guard.current
        window.history.pushState(memory.spare ?? withExitGuard(window.history.state), '')
    }, [])

    // 화면이 바뀔 때마다: 지금 자리를 기억하고, 탭의 뿌리면 가드 칸을 (없을 때만) 얹는다
    useEffect(() => {
        const memory = guard.current
        memory.pathname = pathname
        memory.href = currentHref()
        memory.armedAt = 0
        if (memory.leavingUntil > Date.now()) return
        if (!isTabRootPath(pathname, userId)) return
        if (!onGuardDevice()) return
        if (hasExitGuard(window.history.state)) return
        memory.spare = withExitGuard(window.history.state)
        window.history.pushState(memory.spare, '')
    }, [pathname, userId])

    useEffect(() => {
        const onPopState = () => {
            const memory = guard.current
            const now = Date.now()
            // 우리가 띄운 뒤로가기(두 번째) — 그대로 나가게 둔다
            if (memory.leavingUntil > now) return
            // 이미 다른 자리다(탭 전환 직후 등) — 화면이 곧 바뀐다
            if (currentHref() !== memory.href) {
                memory.armedAt = 0
                return
            }
            const tabRoot = isTabRootPath(memory.pathname, userId)
            const action = nextExitAction({
                device: onGuardDevice(),
                tabRoot,
                sheetOpen: isRecordSheetOpen(),
                armedAt: memory.armedAt,
                now,
            })
            if (action === 'ignore') {
                memory.armedAt = 0
                return
            }
            if (action === 'close-sheet') {
                memory.armedAt = 0
                if (tabRoot) restoreGuard()
                requestRecordSheetClose()
                return
            }
            if (action === 'leave') {
                memory.armedAt = 0
                memory.leavingUntil = now + EXIT_ARM_MS / 2
                window.history.back()
                return
            }
            memory.armedAt = now
            restoreGuard()
            showHint()
        }
        window.addEventListener('popstate', onPopState)
        return () => window.removeEventListener('popstate', onPopState)
    }, [userId, restoreGuard, showHint])

    useEffect(
        () => () => {
            if (hintTimer.current) window.clearTimeout(hintTimer.current)
        },
        [],
    )

    if (!hintKey) return null
    return (
        <div
            key={hintKey}
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4 md:hidden"
        >
            <span className="rounded-full bg-popover px-4 py-2 text-body2 font-medium text-popover-foreground shadow-lg ring-1 ring-border">
                {EXIT_HINT}
            </span>
        </div>
    )
}

type GuardMemory = {
    /** 지금 서 있는 화면의 주소(경로) — popstate는 다시 그리기 전에 온다 */
    pathname: string
    /** 지금 서 있는 화면의 주소(경로 + 검색어) — 이 자리를 떠난 뒤로가기인지 가른다 */
    href: string
    /** 토스트를 띄운 시각(0 = 아직) */
    armedAt: number
    /** 두 번째 뒤로가기로 나가는 중 — 이 시각까지는 개입하지 않는다 */
    leavingUntil: number
    /** 우리가 얹은 가드 칸의 상태(Next의 내부 상태를 그대로 담은 것) */
    spare: unknown
}

function currentHref(): string {
    return `${window.location.pathname}${window.location.search}`
}

/** 지금 이 기기가 가드의 대상인가 — `md` 미만 뷰포트 또는 홈 화면 앱 */
function onGuardDevice(): boolean {
    return isGuardDevice({ narrow: window.matchMedia('(max-width: 767px)').matches, standalone: standaloneNow() })
}
