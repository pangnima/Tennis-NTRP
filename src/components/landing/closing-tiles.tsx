import { Link } from '@/components/common/app-link'
import { ArrowRight } from 'lucide-react'

import { BentoTile, bentoTileClass } from '@/components/landing/bento-tile'
import { LandingCta } from '@/components/landing/landing-cta'
import { PhotoBackdrop } from '@/components/common/photo-backdrop'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = { enter?: 0 | 1 | 2 | 3 | 4; className?: string }

/**
 * 문장 타일 — 밤의 하드 코트 사진 위의 큰 한 문장. 사진은 아래쪽을 비워 찍었고 문장은 그 자리에 놓인다.
 * 막 40%에서 가장 밝은 점도 3.9:1(큰 글자 3:1 — `lib/photos.ts`의 실측).
 */
export function StatementTile({ enter, className }: Props) {
    return (
        <BentoTile enter={enter} className={cn('flex min-h-72 flex-col justify-end p-5 lg:p-8', className)}>
            <PhotoBackdrop slot="night" decorative sizes="(min-width: 1024px) 34vw, 100vw" position="object-[50%_35%]" scrim="bg-background/40" />
            <p className={cn(TYPO.display, 'relative break-keep')}>
                기록이 쉬워야
                <br />
                쌓입니다
            </p>
        </BentoTile>
    )
}

/**
 * 마지막 유도 — 끝까지 읽은 사람이 위로 돌아가지 않게 두 입구를 다시 둔다. 뒤는 아침 클레이 코트의 공 바구니 사진(12-10):
 * 바구니가 오른쪽에 있어 글과 버튼은 왼쪽 — 넓으면 왼쪽이 짙은 가로 그라데이션, 좁으면 버튼이 폭을 다 써서 고른 막(값은 `lib/photos.ts`의 실측).
 */
export function CtaTile({ enter, className }: Props) {
    return (
        <BentoTile enter={enter} className={cn('flex min-h-64 flex-col justify-center gap-5 p-5 lg:p-8', className)}>
            <PhotoBackdrop slot="cta" decorative sizes="(min-width: 1024px) 42vw, 100vw" position="object-[70%_50%]" scrim="bg-background/70 lg:bg-transparent lg:bg-linear-to-r lg:from-background/90 lg:via-background/75 lg:to-background/30" />
            <h2 className={cn(TYPO.h1, 'relative max-w-xs break-keep')}>첫 매칭을 열어 보세요</h2>
            <LandingCta className="relative" />
        </BentoTile>
    )
}

/** 사용 가이드로 가는 타일 — 타일 전체가 링크다. 로그인 없이 열린다 */
export function GuideTile({ enter, className }: Props) {
    return (
        <Link
            href="/guide"
            className={bentoTileClass({ enter, className: cn('group flex items-center justify-between gap-4 p-5 lg:p-8', className) })}
        >
            <span className="min-w-0">
                <span className={cn(TYPO.h4, 'block group-hover:underline')}>사용 가이드</span>
                <span className={cn(TYPO.body2Muted, 'mt-1 block break-keep')}>기록·매칭·통계 쓰는 법을 화면별로 안내합니다</span>
            </span>
            <ArrowRight className="size-6 shrink-0 text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden />
        </Link>
    )
}
