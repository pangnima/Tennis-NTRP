'use client'

import NextLink, { useLinkStatus } from 'next/link'
import type { ComponentProps } from 'react'

import { useReportPending } from '@/components/common/navigation-feedback'

type LinkProps = ComponentProps<typeof NextLink>

/**
 * 앱의 링크는 이것 하나(12-17) — `next/link` 그대로에 **가는 중** 신호만 더한다(`navigation-feedback.tsx`).
 * 눌린 링크가 Next의 `useLinkStatus`로 「가는 중」을 알리면 화면 맨 위 진행 막대가 켜지고 하단 탭·사이드바의 강조가 먼저 옮겨 가며,
 * 같은 링크를 다시 누르면 무시된다. 피드백 자리(`NavigationFeedbackProvider`) 밖(랜딩·인증 화면)에서는 아무것도 하지 않는다.
 * `next/link`를 직접 import하지 않는다(eslint `no-restricted-imports`).
 */
export function Link({ children, ...props }: LinkProps) {
    return (
        <NextLink {...props}>
            {children}
            <PendingSignal href={hrefText(props.href)} />
        </NextLink>
    )
}

/** `useLinkStatus`는 링크 안쪽 자손에서만 그 링크의 상태를 읽는다 — 그래서 그리는 것 없는 자식 하나를 둔다 */
function PendingSignal({ href }: { href: string }) {
    const { pending } = useLinkStatus()
    useReportPending(href, pending)
    return null
}

/** 피드백이 견주는 주소 글자 — 객체 href(`{ pathname, query }`)도 같은 모양으로 */
function hrefText(href: LinkProps['href']): string {
    if (typeof href === 'string') return href
    if (href.search) return `${href.pathname ?? ''}${href.search}`
    const query = href.query && typeof href.query === 'object'
        ? new URLSearchParams(Object.entries(href.query).flatMap(([k, v]) => (v == null ? [] : [[k, String(v)]]))).toString()
        : ''
    return `${href.pathname ?? ''}${query ? `?${query}` : ''}`
}
