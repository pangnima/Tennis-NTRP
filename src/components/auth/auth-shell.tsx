import Link from 'next/link'
import type { ReactNode } from 'react'

import { BrandLogo } from '@/components/common/brand-logo'
import { PhotoBackdrop } from '@/components/common/photo-backdrop'
import { TYPO } from '@/lib/design/tokens'
import type { PhotoSlot } from '@/lib/photos'
import { cn } from '@/lib/utils'

type Props = {
    photo: PhotoSlot
    /** 사진 위의 한 줄(넓은 화면만) — 없으면 로고만 */
    caption?: ReactNode
    /** 넓은 화면의 사진 타일에서 남길 쪽 — 사진과 타일의 비율이 다를 때 */
    position?: string
    /** 폼 열의 폭 — 가입처럼 두 칸짜리 줄이 있는 폼은 md */
    width?: 'sm' | 'md'
    children: ReactNode
}

const WIDTH = { sm: 'max-w-sm', md: 'max-w-md' } as const

/**
 * 인증 화면(로그인·가입·아이디/비밀번호 찾기·재설정)의 틀 — 랜딩 벤토와 같은 사진 타일(12-10).
 * 넓은 화면: 왼쪽 절반 = 화면에 붙어 있는 사진 타일(로고 + 한 줄), 오른쪽 = 폼(폼만 스크롤).
 * 좁은 화면: 폼 위에 낮은 사진 띠 + 로고, 긴 폼이면 띠도 함께 올라간다.
 * 스크롤 그릇과 가운데 정렬 그릇을 나눈다(RS-3), 스크롤 그릇은 `relative`(sr-only가 문서를 늘리지 않게 — H15).
 * 사진은 먼저 받지 않는다(`preload` 없음 — 폼 화면의 주인은 폼이고, 넓은 화면과 좁은 화면이 다른 크기를 골라 미리 받은 것이 버려졌다).
 * 색은 레이아웃이 다크로 고정한다. 스크림 값은 `lib/photos.ts`의 실측을 따른다.
 */
export function AuthShell({ photo, caption, position, width = 'sm', children }: Props) {
    return (
        <div className="grid h-full lg:grid-cols-2">
            <div className="relative hidden p-3 pr-0 lg:block">
                <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-10">
                    <PhotoBackdrop slot={photo} decorative sizes="50vw" position={position} scrim="bg-linear-to-b from-background/70 via-background/20 to-background/80" />
                    <Link href="/" className="relative inline-flex self-start" aria-label="ntrp.me 홈">
                        <BrandLogo size="md" />
                    </Link>
                    {caption && <p className={cn(TYPO.h1, 'relative max-w-md break-keep')}>{caption}</p>}
                </div>
            </div>

            <div className="relative overflow-y-auto">
                <div className="flex min-h-full flex-col px-3 pt-3 pb-10 lg:justify-center lg:px-16 lg:py-10 xl:px-24">
                    <div className="relative h-36 shrink-0 overflow-hidden rounded-2xl lg:hidden">
                        <PhotoBackdrop slot={photo} decorative sizes="100vw" position="object-[50%_70%]" scrim="bg-background/40" />
                        <Link href="/" className="absolute top-4 left-4 inline-flex" aria-label="ntrp.me 홈">
                            <BrandLogo size="md" />
                        </Link>
                    </div>
                    <div className={cn('mx-auto mt-8 w-full px-3 lg:mt-0 lg:px-0', WIDTH[width])}>{children}</div>
                </div>
            </div>
        </div>
    )
}
