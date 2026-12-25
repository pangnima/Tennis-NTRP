import { Link } from '@/components/common/app-link'
import { ArrowRight } from 'lucide-react'

import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

export type TileLink = { href: string; label: string }

/**
 * 기능 타일의 바로가기 — 그 기능의 화면으로 가는 글자 링크 둘(오너 요청 12-10). 랜딩은 로그인하지 않은 사람만 보므로
 * 누르면 로그인 화면을 거쳐(미들웨어의 `/login?next=`) 로그인 뒤 그 화면에 닿는다.
 * 글자는 굵은 본문, 누르는 높이는 44px(`min-h-11`) — 손가락으로 누르는 링크다.
 * 미리 받지 않는다(`prefetch={false}`) — 비로그인이라 미리 받아도 로그인 화면으로 튕기는 요청만 쌓인다.
 */
export function TileLinks({ links, className }: { links: readonly TileLink[]; className?: string }) {
    return (
        <ul className={cn('flex flex-wrap gap-x-5', className)}>
            {links.map((link) => (
                <li key={link.href}>
                    <Link href={link.href} prefetch={false} className={cn(TYPO.bodyStrong, 'group inline-flex min-h-11 items-center gap-1.5 hover:underline')}>
                        {link.label}
                        <ArrowRight className="size-4 text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />
                    </Link>
                </li>
            ))}
        </ul>
    )
}
