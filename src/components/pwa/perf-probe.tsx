'use client'

import { useEffect, useState, type ComponentType } from 'react'

import { PERF_FLAG_KEY, perfSwitch } from '@/lib/pwa/perf-probe'

type PanelProps = { hydratedMs: number; onClose: () => void }

/**
 * 실기기 속도 진단의 문(12-23) — 주소에 `?perf=1`을 붙여 연 기기에서만 화면 구석에 숫자 판(`PerfProbePanel`)을 띄운다.
 * 보통 사용자에게는 아무것도 하지 않는다: 저장된 표시 하나를 읽고 끝나며, 판의 코드는 **켠 기기에서만** 내려받는다.
 * 무엇을 왜 재는지는 `lib/pwa/perf-probe.ts`, 끄는 법은 판의 [끄기] 또는 `?perf=0`.
 */
export function PerfProbe() {
    const [panel, setPanel] = useState<{ Panel: ComponentType<PanelProps>; hydratedMs: number } | null>(null)

    useEffect(() => {
        // 이 effect가 도는 때 = 스크립트가 실려 화면이 반응하기 시작한 때
        const hydratedMs = performance.now()
        let enabled = false
        try {
            const decision = perfSwitch(window.location.search, localStorage.getItem(PERF_FLAG_KEY))
            if (decision.write === 'set') localStorage.setItem(PERF_FLAG_KEY, '1')
            if (decision.write === 'clear') localStorage.removeItem(PERF_FLAG_KEY)
            enabled = decision.enabled
        } catch {
            // 저장소를 못 쓰는 브라우저 — 주소의 표시만 본다(이 문서에서만 켜진다)
            enabled = perfSwitch(window.location.search, null).enabled
        }
        if (!enabled) return
        let alive = true
        void import('@/components/pwa/perf-probe-panel').then((module) => {
            if (alive) setPanel({ Panel: module.PerfProbePanel, hydratedMs })
        })
        return () => { alive = false }
    }, [])

    if (!panel) return null
    const { Panel, hydratedMs } = panel
    return <Panel hydratedMs={hydratedMs} onClose={() => setPanel(null)} />
}
