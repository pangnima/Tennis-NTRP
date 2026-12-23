'use client'

import { useEffect, useState } from 'react'

type Loaded = { src: string; url: string; file: File }

/**
 * 공유 카드 그림을 **한 번만** 받아 미리보기 · 공유 · 저장이 함께 쓴다(12-23).
 * 까닭 둘: ① 카드는 `no-store`라 주소를 세 번 쓰면 서버가 세 번 그린다 ② `navigator.share`는 누른 그 손짓 안에서 불러야 한다 —
 * 누른 뒤에 그림을 받으면 그 사이 손짓의 시효가 지나 브라우저가 거절한다(아이폰). 그래서 팝업을 열 때 미리 받아 둔다.
 * 이 훅은 팝업의 본문이 열려 있는 동안만 산다(닫으면 사라지고 주소를 거둔다).
 */
export function useShareImage(src: string, fileName: string) {
    const [held, setLoaded] = useState<Loaded | null>(null)
    const [failedSrc, setFailed] = useState<string | null>(null)

    useEffect(() => {
        const abort = new AbortController()
        let url: string | null = null
        fetch(src, { signal: abort.signal, credentials: 'same-origin' })
            .then((res) => {
                // 로그인 화면으로 넘어간 응답(HTML)을 그림으로 쓰지 않는다
                if (!res.ok || !res.headers.get('content-type')?.startsWith('image/png')) throw new Error('not an image')
                return res.blob()
            })
            .then((blob) => {
                url = URL.createObjectURL(blob)
                setLoaded({ src, url, file: new File([blob], fileName, { type: 'image/png' }) })
            })
            .catch(() => { if (!abort.signal.aborted) setFailed(src) })
        return () => {
            abort.abort()
            if (url) URL.revokeObjectURL(url)
        }
    }, [src, fileName])

    // 주소가 바뀌면([이름 표시]) 새 그림이 올 때까지 「만드는 중」이다 — 거둔 옛 주소를 그리지 않는다
    const loaded = held?.src === src ? held : null
    const failed = failedSrc === src

    /** 이 기기가 그림 파일을 공유 시트로 넘길 수 있나 — 휴대폰은 대개 되고 PC 브라우저는 대개 안 된다 */
    const canShare = !!loaded && typeof navigator.canShare === 'function' && navigator.canShare({ files: [loaded.file] })
    return { loaded, failed, canShare }
}
