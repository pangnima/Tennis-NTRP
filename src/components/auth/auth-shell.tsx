import { Link } from '@/components/common/app-link'
import type { ReactNode } from 'react'

import { BrandLogo } from '@/components/common/brand-logo'
import { PhotoBackdrop } from '@/components/common/photo-backdrop'
import { PushSyncedReset } from '@/components/pwa/push-synced-reset'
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
 * 넓은 화면: 가운데 1024px 한 판(12-10 — 화면 절반을 채운 사진이 너무 넓었다) — 왼쪽 5/11 = **화면 위아래를 채우고 멈춰 있는 사진 카드**(로고 + 한 줄),
 * 오른쪽 = 폼. 폼은 가운데 정렬하지 않고 **위에 붙여** 제목이 사진 카드의 로고와 같은 줄에서 시작한다(오너 12-10 — 높이가 다른 두 덩어리가
 * 각자 가운데 정렬되어 어긋나 보였다). 페이지 전체가 한 그릇으로 스크롤하고(스크롤 막대가 화면 가운데 서지 않게) 사진 카드는 그대로 있다.
 * 좁은 화면: 폼 위에 낮은 사진 띠 + 로고, 긴 폼이면 띠도 함께 올라간다.
 * 스크롤 그릇과 가운데 정렬 그릇을 나눈다(RS-3), 스크롤 그릇은 `relative`(sr-only가 문서를 늘리지 않게 — H15).
 * 사진은 먼저 받지 않는다(`preload` 없음 — 폼 화면의 주인은 폼이고, 넓은 화면과 좁은 화면이 다른 크기를 골라 미리 받은 것이 버려졌다).
 * 열리면 이 탭의 알림 구독 맞춤 표시를 지운다(`PushSyncedReset` — 다음 로그인에서 다시 맞춘다).
 * 색은 레이아웃이 다크로 고정한다. 스크림 값은 `lib/photos.ts`의 실측을 따른다.
 */
export function AuthShell({ photo, caption, position, width = 'sm', children }: Props) {
    return (
        <div className="relative h-full overflow-y-auto">
            <PushSyncedReset />
            <div className="mx-auto grid min-h-full w-full lg:max-w-5xl lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:px-6">
                <div className="sticky top-0 hidden h-dvh py-3 lg:block">
                    <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-8">
                        <PhotoBackdrop slot={photo} decorative sizes="440px" position={position} scrim="bg-linear-to-b from-background/70 via-background/20 to-background/80" />
                        <Link href="/" className="relative inline-flex self-start" aria-label="ntrp.me 홈">
                            <BrandLogo size="md" />
                        </Link>
                        {caption && <p className={cn(TYPO.h2, 'relative break-keep')}>{caption}</p>}
                    </div>
                </div>

                <div className="flex min-h-full flex-col px-3 pt-3 pb-10 lg:px-0 lg:pt-11 lg:pb-16">
                    <div className="relative h-36 shrink-0 overflow-hidden rounded-2xl lg:hidden">
                        <PhotoBackdrop slot={photo} decorative sizes="100vw" position="object-[50%_70%]" scrim="bg-background/40" />
                        <Link href="/" className="absolute top-4 left-4 inline-flex" aria-label="ntrp.me 홈">
                            <BrandLogo size="md" />
                        </Link>
                    </div>
                    <div className={cn('mx-auto mt-8 w-full px-3 lg:mt-0 lg:ml-0 lg:px-0', WIDTH[width])}>{children}</div>
                </div>
            </div>
        </div>
    )
}
