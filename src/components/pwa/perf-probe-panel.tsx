'use client'

import { useState } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { usePerfLoad, usePerfMoves, usePerfReturns } from '@/components/pwa/use-perf-probe'
import { useViewportLines } from '@/components/pwa/use-viewport-probe'
import { TYPO } from '@/lib/design/tokens'
import { PERF_FLAG_KEY, perfLines, perfReport } from '@/lib/pwa/perf-probe'

/**
 * 속도 진단 판 — `?perf=1`로 켠 기기의 화면 왼쪽 아래(하단 탭 위)에 뜬다(`PerfProbe`가 그 기기에서만 내려받는다).
 *
 * 맨 위 묶음은 **이 문서가 어떻게 열렸나**다: 새로 열기/새로고침 · 버려진 탭을 다시 받았나 · 첫 바이트 · 첫 그림.
 * 백그라운드에서 돌아왔을 때 이 묶음의 값이 새로 바뀌어 있으면 기기가 문서를 다시 받은 것이고, 그대로면 화면이 살아 있던 것이다
 * (그때는 아래 「복귀」 줄이 하나 는다). 그 아래는 앱 안의 이동(누름 → 틀 → 내용)이다.
 * 값은 이 화면에만 있다 — [복사]가 클립보드에 넣어 줄 뿐 어디에도 보내지 않는다.
 */
export function PerfProbePanel({ hydratedMs, onClose }: { hydratedMs: number; onClose: () => void }) {
    const load = usePerfLoad(hydratedMs)
    const moves = usePerfMoves()
    const returns = usePerfReturns()
    const [open, setOpen] = useState(true)
    const [copied, setCopied] = useState(false)
    // 속도 줄 아래에 화면 높이 진단(12-23 — 당겨 새로고침 뒤 하단 탭이 가려진 신고, `use-viewport-probe.ts`)
    const viewport = useViewportLines()
    const lines = [...perfLines(load, moves, returns), ...viewport]

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(perfReport(lines))
            setCopied(true)
            window.setTimeout(() => setCopied(false), 2_000)
        } catch {
            // 클립보드를 못 쓰는 자리(권한·비보안 주소) — 화면의 값을 그대로 읽는다
        }
    }
    const turnOff = () => {
        try {
            localStorage.removeItem(PERF_FLAG_KEY)
        } catch {
            // 저장소가 막혀 있으면 지울 표시도 없다
        }
        onClose()
    }

    return (
        <aside aria-label="속도 진단" className="fixed bottom-20 left-2 z-50 w-64 max-w-[calc(100vw-1rem)] rounded-lg border border-border bg-card p-2 shadow-lg">
            <div className="flex items-center gap-1">
                <ActionButton size="xs" variant="ghost" aria-expanded={open} onClick={() => setOpen((prev) => !prev)}>속도 진단</ActionButton>
                <div className="flex-1" />
                <ActionButton size="xs" variant="ghost" onClick={copy}>{copied ? '복사됨' : '복사'}</ActionButton>
                <ActionButton size="xs" variant="ghost" onClick={turnOff}>끄기</ActionButton>
            </div>
            {open && (
                <dl className="mt-1 space-y-1">
                    {lines.map((line, index) => (
                        <div key={`${index}-${line.label}`} className="flex items-baseline justify-between gap-2">
                            <dt className={TYPO.caption}>{line.label}</dt>
                            <dd className={`${TYPO.captionStrong} text-right tabular-nums`}>{line.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </aside>
    )
}
