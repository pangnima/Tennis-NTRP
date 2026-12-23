'use client'

import { useMemo, useSyncExternalStore } from 'react'

import { BracketEditor } from '@/components/bracket/bracket-editor'
import { BracketSharedView } from '@/components/bracket/bracket-shared-view'
import { Toaster } from '@/components/common/toaster'
import { decodeShare, isShareHash } from '@/lib/bracket/codec'
import { getHash, getServerHash, subscribeHash } from '@/lib/bracket/store'

/**
 * 공개 대진표 작성기(`/bracket`)의 브라우저 쪽 — **주소에 대진표가 담겨 있으면 보기 전용, 없으면 작성 화면**이다.
 * 서버 그림과 첫 그림은 해시를 모른다(빈 작성 화면) — 붙은 뒤에 이 기기의 주소를 읽어 다시 그린다.
 * 해시를 읽지 못하면(잘린 링크) 작성 화면에 한 줄로 알린다 — 아무 말이 없으면 고장으로 보인다.
 */
export function BracketApp() {
    const hash = useSyncExternalStore(subscribeHash, getHash, getServerHash)
    const shared = useMemo(() => (isShareHash(hash) ? decodeShare(hash) : null), [hash])
    return (
        <>
            {shared ? <BracketSharedView setup={shared.setup} result={shared.result} /> : <BracketEditor broken={isShareHash(hash)} />}
            {/* 토스트 자리는 `(main)` 레이아웃에만 있다 — 이 화면은 그 밖(`(legal)`)이라 「복사했습니다」를 띄울 자리를 스스로 둔다 */}
            <Toaster />
        </>
    )
}
