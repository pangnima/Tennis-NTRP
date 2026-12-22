/**
 * 실기기 속도 진단(`?perf=1`)의 순수 규칙 — 켜고 끄기 · 숫자 읽기 · 화면과 복사에 쓰는 글자(12-23).
 *
 * 왜 필요한가: 「백그라운드에서 돌아오면 화면이 늦게 뜬다」는 말은 두 가지 일 가운데 하나다 — ① 기기가 탭을 버려
 * **문서를 처음부터 다시 받는다** ② 화면은 살아 있고 **그 뒤의 첫 이동이 느리다**. 고치는 자리가 다른데(①은 첫 바이트까지의
 * 서버 구간 · ②는 받아 둔 화면 먼저) 개발 PC에서는 ①이 재현되지 않는다. 그래서 오너의 기기에서 값을 읽는다.
 * 값은 **그 기기 화면에만** 있다 — 저장하지도 보내지도 않는다(끄면 사라진다). `docs/perf/navigation-latency.md` 3절 ⑦.
 */

/** 켜 둔 기기의 표시(localStorage) — 주소의 `?perf=1`이 남기고 `?perf=0`·[끄기]가 지운다 */
export const PERF_FLAG_KEY = 'ntrp-perf'
/** 화면이 숨은 시각(sessionStorage) — 다음 문서가 「숨었다가 다시 받아졌나」를 가르는 값 */
export const PERF_HIDDEN_AT_KEY = 'ntrp-perf-hidden-at'
/** 이보다 오래 숨었다가 문서를 새로 받았으면 기기가 탭을 껐다 켠 것으로 본다(보통의 이동·새로고침은 0초다) */
export const RELOAD_AFTER_HIDDEN_MS = 10_000

export type PerfSwitch = { enabled: boolean; write: 'set' | 'clear' | 'none' }

/** 주소의 `?perf=1`(켜기) · `?perf=0`(끄기)이 먼저고, 없으면 저장된 표시를 따른다 */
export function perfSwitch(search: string, stored: string | null): PerfSwitch {
    const param = new URLSearchParams(search).get('perf')
    if (param === '1') return { enabled: true, write: 'set' }
    if (param === '0') return { enabled: false, write: 'clear' }
    return { enabled: stored === '1', write: 'none' }
}

/** 이 문서가 어떻게 열렸나 */
export type PerfLoad = {
    /** `navigate` · `reload` · `back_forward` · `prerender` */
    type: string
    /** 크롬이 메모리를 비우려 버린 탭을 다시 받았나(`document.wasDiscarded` — 다른 브라우저는 null) */
    discarded: boolean | null
    /** 숨은 뒤 이 문서를 받기 시작하기까지 — 문서가 이어졌으면 null */
    goneAfterHiddenMs: number | null
    redirects: number
    ttfbMs: number | null
    fcpMs: number | null
    /** 스크립트가 실려 화면이 반응하기 시작한 때 */
    hydratedMs: number | null
    splash: 'off' | 'shown'
}
/** 앱 안의 이동 한 번 — 누름부터 새 주소의 틀까지 · 내용이 멈출 때까지 */
export type PerfMove = { path: string; commitMs: number; settledMs: number | null }
/** 살아 있는 화면으로 돌아온 한 번 */
export type PerfReturn = { hiddenMs: number; frameMs: number | null }

export type PerfLine = { label: string; value: string }

export function formatMs(ms: number | null): string {
    if (ms === null || !Number.isFinite(ms)) return '—'
    if (ms < 1_000) return `${Math.round(ms)}ms`
    if (ms < 60_000) return `${(ms / 1_000).toFixed(2)}초`
    const seconds = Math.round(ms / 1_000)
    return `${Math.floor(seconds / 60)}분 ${seconds % 60}초`
}

/** 주소의 긴 식별자(회원 id · 초대 토큰)는 싣지 않는다 — 복사해 건네는 글자에 남지 않게 */
export function shortPath(path: string): string {
    return path.replace(/\/[A-Za-z0-9_-]{16,}(?=\/|$)/g, '/:id')
}

const ENTRY_LABEL: Record<string, string> = { navigate: '새로 열기', reload: '새로고침', back_forward: '뒤로·앞으로', prerender: '미리 그림' }

export function perfLines(load: PerfLoad, moves: PerfMove[], returns: PerfReturn[]): PerfLine[] {
    const lines: PerfLine[] = [
        { label: '문서', value: [ENTRY_LABEL[load.type] ?? load.type, load.discarded ? '버려진 탭을 다시 받음' : null].filter(Boolean).join(' · ') },
    ]
    if (load.goneAfterHiddenMs !== null && load.goneAfterHiddenMs >= RELOAD_AFTER_HIDDEN_MS) {
        lines.push({ label: '꺼졌다 켜짐', value: `${formatMs(load.goneAfterHiddenMs)} 숨은 뒤 문서를 다시 받음` })
    }
    if (load.redirects > 0) lines.push({ label: '리다이렉트', value: `${load.redirects}번` })
    lines.push(
        { label: '첫 바이트', value: formatMs(load.ttfbMs) },
        { label: '첫 그림', value: formatMs(load.fcpMs) },
        { label: '스크립트 준비', value: formatMs(load.hydratedMs) },
        { label: '스플래시', value: load.splash === 'off' ? '없음' : '보임' },
    )
    for (const move of moves) lines.push({ label: `이동 ${shortPath(move.path)}`, value: `틀 ${formatMs(move.commitMs)} · 내용 ${formatMs(move.settledMs)}` })
    for (const back of returns) lines.push({ label: '복귀', value: `${formatMs(back.hiddenMs)} 숨음 · 첫 프레임 ${formatMs(back.frameMs)}` })
    return lines
}

/** [복사]가 클립보드에 넣는 글자 — 한 줄에 하나 */
export function perfReport(lines: PerfLine[]): string {
    return lines.map((line) => `${line.label}: ${line.value}`).join('\n')
}
