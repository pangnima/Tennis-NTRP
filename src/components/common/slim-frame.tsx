import type { ReactNode } from 'react'

import { Link } from '@/components/common/app-link'
import { BrandLogo } from '@/components/common/brand-logo'

/**
 * 초대 링크 화면의 얇은 틀 — 로고와 본문뿐이다(클럽 초대 `/clubs/join/<token>` · 친구 초대 `/friends/join/<token>`).
 * **`(main)` 밖의 화면이 쓴다**: 그 레이아웃의 프로필 완성 게이트는 돌아올 곳(`next`)을 잃어, 소셜 가입자가 초대 링크로 와도
 * 완성 뒤 홈에 떨어졌다. 스크롤은 이 그릇이 맡는다(문서는 스크롤되지 않는다 — 그래서 `relative`).
 */
export function SlimFrame({ children }: { children: ReactNode }) {
    return (
        <div className="relative h-dvh overflow-y-auto bg-background text-foreground">
            <header className="border-b border-border px-4 py-4 md:px-6">
                <Link href="/" className="inline-flex text-foreground" aria-label="ntrp.me 홈">
                    <BrandLogo size="md" />
                </Link>
            </header>
            <main className="p-4 md:p-6">{children}</main>
        </div>
    )
}
