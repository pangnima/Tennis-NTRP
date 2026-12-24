'use client'

import { useEffect, useMemo, useSyncExternalStore } from 'react'

import { BracketEditor } from '@/components/bracket/bracket-editor'
import { BracketSharedView } from '@/components/bracket/bracket-shared-view'
import { Toaster } from '@/components/common/toaster'
import { decodeShare, isShareHash } from '@/lib/bracket/codec'
import { sweepHandoff } from '@/lib/bracket/handoff-store'
import { getHash, getServerHash, subscribeHash } from '@/lib/bracket/store'

/**
 * 인쇄하는 동안만 밝은 테마로 — 다크 테마의 밝은 글자는 흰 종이에 보이지 않는다(브라우저는 바탕색을 찍지 않는다).
 * 새 색을 두지 않고 이미 있는 밝은 테마 토큰을 그대로 쓴다: `<html>`의 `dark`를 인쇄 직전에 떼고 끝나면 돌려놓는다.
 */
function usePrintLight() {
    useEffect(() => {
        const root = document.documentElement
        let wasDark = false
        const before = () => {
            wasDark = root.classList.contains('dark')
            root.classList.remove('dark')
        }
        const after = () => {
            if (wasDark) root.classList.add('dark')
            wasDark = false
        }
        window.addEventListener('beforeprint', before)
        window.addEventListener('afterprint', after)
        return () => {
            after()
            window.removeEventListener('beforeprint', before)
            window.removeEventListener('afterprint', after)
        }
    }, [])
}

/**
 * 공개 대진표 작성기(`/bracket`)의 브라우저 쪽 — **주소에 대진표가 담겨 있으면 보기 전용, 없으면 작성 화면**이다.
 * 서버 그림과 첫 그림은 해시를 모른다(빈 작성 화면) — 붙은 뒤에 이 기기의 주소를 읽어 다시 그린다.
 * 해시를 읽지 못하면(잘린 링크) 작성 화면에 한 줄로 알린다 — 아무 말이 없으면 고장으로 보인다.
 */
export function BracketApp() {
    const hash = useSyncExternalStore(subscribeHash, getHash, getServerHash)
    usePrintLight()
    // 매칭으로 넘기려다 쓰지 않고 떠난 꾸러미 — 30분이 지났으면 이 화면을 다시 열 때 지운다(`lib/bracket/handoff-store.ts`)
    useEffect(sweepHandoff, [])
    const shared = useMemo(() => (isShareHash(hash) ? decodeShare(hash) : null), [hash])
    return (
        <>
            {shared ? <BracketSharedView setup={shared.setup} result={shared.result} /> : <BracketEditor broken={isShareHash(hash)} />}
            {/* 토스트 자리는 `(main)` 레이아웃에만 있다 — 이 화면은 그 밖(`(legal)`)이라 「복사했습니다」를 띄울 자리를 스스로 둔다 */}
            <Toaster />
        </>
    )
}
