'use client'

import { useEffect, useState } from 'react'

import { paintBracketCards } from '@/lib/bracket/card-paint'
import type { BracketResult, BracketSetup } from '@/lib/bracket/types'

export type BracketCardPage = { url: string; file: File }

/**
 * 대진표 이미지를 **팝업을 열 때 한 번** 그려 미리보기 · 공유 · 저장이 함께 쓴다(경기 결과 공유 카드의 `useShareImage`와 같은 까닭 —
 * `navigator.share`는 누른 그 손짓 안에서 불러야 해서, 누른 뒤에 그리면 브라우저가 거절한다).
 * 이 훅은 팝업의 본문이 열려 있는 동안만 산다 — 닫으면 그림의 주소를 거둔다.
 */
export function useBracketCard(setup: BracketSetup, result: Pick<BracketResult, 'rounds'>, fileBase: string) {
    const [pages, setPages] = useState<BracketCardPage[] | null>(null)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        let alive = true
        const urls: string[] = []
        paintBracketCards(setup, result)
            .then((blobs) => {
                if (!alive) return
                setPages(blobs.map((blob, i) => {
                    const url = URL.createObjectURL(blob)
                    urls.push(url)
                    return { url, file: new File([blob], `${fileBase}${blobs.length > 1 ? `-${i + 1}` : ''}.png`, { type: 'image/png' }) }
                }))
            })
            .catch(() => { if (alive) setFailed(true) })
        return () => {
            alive = false
            for (const url of urls) URL.revokeObjectURL(url)
        }
    }, [setup, result, fileBase])

    /** 이 기기가 그림 파일을 공유 시트로 넘길 수 있나 — 휴대폰은 대개 되고 PC 브라우저는 대개 안 된다 */
    const canShare = !!pages && typeof navigator.canShare === 'function' && navigator.canShare({ files: pages.map((page) => page.file) })
    return { pages, failed, canShare }
}
