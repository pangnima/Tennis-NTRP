'use client'

import { useRouter } from 'next/navigation'
import { startTransition, useEffect } from 'react'

import {
    RETURN_DELAY_MS, arrivalFreshness, canAutoRefresh, clockOffset, isOwnRefresh, shouldRefreshOnReturn,
} from '@/lib/navigation/freshness'

/**
 * **받아 둔 화면을 보인 뒤, 뒤에서 다시 받는다**(12-23 오너 결정 — 규칙은 `lib/navigation/freshness.ts`).
 *
 * 다시 받기는 `router.refresh()` 하나다: 지금 화면을 새 값으로 바꾸고(스크롤 · 적던 값 · 열린 메뉴는 그대로), 받아 둔 다른 탭도
 * 모두 버리고 새로 받게 한다. 진행 막대는 뜨지 않는다 — 이동이 아니라서다. 화면은 이미 보이고 있다.
 *
 * ⚠ **회선이 닿는지 먼저 본다**(`reachable`). Next는 이 요청이 실패하면 그 주소를 문서째 다시 연다 — 코트의 약한 회선에서
 * 멀쩡히 읽던 화면이 「연결할 수 없음」으로 바뀐다. 사람이 누른 이동이면 받아들일 일이지만 저절로 한 일로는 안 된다.
 * 그래서 프록시도 함수도 지나지 않는 작은 정적 파일을 먼저 두드려 보고, 3초 안에 답이 없으면 그만둔다.
 *
 * 아래 값들은 화면이 아니라 **문서 하나에 하나**다(라우터가 받아 둔 조각들도 그렇다) — 그래서 state가 아니라 모듈 변수다.
 */
let offset: number | null = null
/** 서버 액션(또는 문서 로드)이 셸을 다시 그린 시각 — 그 전에 받아 둔 화면은 내 쓰기를 모른다 */
let lastWriteAt: number | null = null
/** 내가 `router.refresh()`를 부른 시각(기기) — 그 결과로 온 셸을 「쓰기」로 세지 않으려고 */
let ownRefreshAt: number | null = null
const lastAutoAt = new Map<string, number>()

const PROBE_URL = '/sw.js'
const PROBE_TIMEOUT_MS = 3_000

/** 회선이 닿나 — CDN의 정적 파일 머리만 받아 본다(프록시 · 함수 · DB 어느 것도 깨우지 않는다) */
async function reachable(): Promise<boolean> {
    if (!navigator.onLine) return false
    const abort = new AbortController()
    const timer = window.setTimeout(() => abort.abort(), PROBE_TIMEOUT_MS)
    try {
        const res = await fetch(PROBE_URL, { method: 'HEAD', cache: 'no-store', signal: abort.signal })
        return res.ok
    } catch {
        return false
    } finally {
        window.clearTimeout(timer)
    }
}

type Refresher = { refresh: () => void }

/** 지금 주소를 조용히 다시 받는다 — 같은 주소는 `AUTO_REFRESH_GAP_MS`에 한 번, 닿는 회선에서만, 그 사이 화면을 옮겼으면 그만둔다 */
function refreshQuietly(router: Refresher): void {
    const path = window.location.pathname
    const now = Date.now()
    if (!canAutoRefresh(lastAutoAt.get(path), now)) return
    lastAutoAt.set(path, now)
    void reachable().then((ok) => {
        if (!ok || window.location.pathname !== path || document.visibilityState !== 'visible') return
        ownRefreshAt = Date.now()
        startTransition(() => router.refresh())
    })
}

/**
 * 셸에 하나 — ① 셸이 새로 그려질 때마다 그 시각을 받아 「내 쓰기」를 적어 두고 ② 숨어 있다 돌아오면 읽는 화면을 다시 받는다.
 *
 * ①: 탭 사이 이동에서는 셸이 다시 그려지지 않는다. 셸이 새로 왔다면 서버 액션이 화면을 다시 그렸거나(`refresh()`), 문서를 새로 받았거나,
 * 여기서 부른 다시 받기다. 앞의 둘만 쓰기로 센다 — 서버 액션의 `refresh()`는 받아 둔 다른 탭을 버리지 않아서, 그 탭들은 쓰기 전의 값이다.
 * ②: 30초 넘게 다른 앱에 있다 오면 서버 쪽이 다 식어 있다(프록시 · 함수 · DB · 출입증). 보이는 화면은 그대로 두고 뒤에서 한 번 받으면
 * 그 길이 데워지고 종 · 진행 중 표시 · 받아 둔 탭 넷이 함께 새것이 된다. 그리는 것은 없다.
 */
export function FreshnessRoot({ serverNow }: { serverNow: number }) {
    const router = useRouter()

    useEffect(() => {
        const now = Date.now()
        offset = clockOffset(offset, now, serverNow)
        const own = isOwnRefresh(ownRefreshAt, now)
        ownRefreshAt = null
        if (!own) lastWriteAt = Math.max(lastWriteAt ?? 0, serverNow)
    }, [serverNow])

    useEffect(() => {
        let hiddenAt: number | null = document.visibilityState === 'hidden' ? Date.now() : null
        let timer: number | undefined
        const onVisibility = () => {
            window.clearTimeout(timer)
            if (document.visibilityState === 'hidden') {
                hiddenAt = Date.now()
                return
            }
            const hiddenMs = hiddenAt === null ? 0 : Date.now() - hiddenAt
            hiddenAt = null
            if (!shouldRefreshOnReturn({ hiddenMs, pathname: window.location.pathname, online: navigator.onLine })) return
            timer = window.setTimeout(() => refreshQuietly(router), RETURN_DELAY_MS)
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
            document.removeEventListener('visibilitychange', onVisibility)
            window.clearTimeout(timer)
        }
    }, [router])

    return null
}

/**
 * 탭 뿌리 페이지에 하나 — 이 화면이 그려진 시각(`renderedAt`)을 받아, 낡은 화면이면 보인 뒤에 다시 받는다.
 * 방금 서버에서 받은 화면(보통 이동 · 다시 받은 직후)은 새것이라 아무 일도 없다. 그리는 것은 없다.
 */
export function FreshOnArrival({ renderedAt }: { renderedAt: number }) {
    const router = useRouter()
    useEffect(() => {
        const now = Date.now()
        offset = clockOffset(offset, now, renderedAt)
        if (arrivalFreshness({ renderedAt, lastWriteAt, serverNow: now - offset }) !== 'fresh') refreshQuietly(router)
    }, [renderedAt, router])
    return null
}
