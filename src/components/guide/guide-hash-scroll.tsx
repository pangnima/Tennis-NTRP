'use client'

import { useEffect } from 'react'

/**
 * `/guide#절`로 처음 열 때 그 절로 스크롤한다(12-15 E2E — 비로그인 링크에서 맨 위에 머물렀다).
 * 원인: `(main)/loading.tsx`가 있어 본문이 숨은 그릇(`<div hidden id="S:0">`)으로 스트리밍된 뒤 자리에 끼워진다 — 브라우저가 해시를 처리하는
 * 순간 대상 절은 숨어 있고, 끼워진 뒤에는 다시 찾지 않는다. 이 조각은 본문과 함께 끼워지므로 그때 한 번 찾는다.
 * 스크롤 그릇은 문서가 아니라 셸의 `<main>`이다 — `scrollIntoView`는 가장 가까운 스크롤 조상을 움직인다(절의 `scroll-mt-4`도 따른다).
 * 해시가 없거나 절이 없으면 아무것도 하지 않는다 — 이미 그 자리에 있어도 같은 자리로 갈 뿐이라 로그인 상태에서도 무해하다.
 */
export function GuideHashScroll() {
    useEffect(() => {
        const id = decodeURIComponent(window.location.hash.slice(1))
        if (!id) return
        document.getElementById(id)?.scrollIntoView({ block: 'start' })
    }, [])
    return null
}
