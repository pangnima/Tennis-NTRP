import Image from 'next/image'

import { LANDING_PHOTOS, type LandingPhotoSlot } from '@/components/landing/landing-photos'
import { cn } from '@/lib/utils'

type Props = {
    slot: LandingPhotoSlot
    /** 브라우저가 고르는 너비 — 타일이 화면에서 차지하는 폭 */
    sizes: string
    /** 글자를 올릴 때 사진과 글자 사이의 어두운 막(값은 `landing-photos.ts`의 실측) */
    scrim?: string
    /** 사진의 어느 쪽을 남길지 — 타일 비율이 사진과 다를 때 */
    position?: string
    /** 첫 화면의 사진(가장 큰 그림)만 — 먼저 받는다 */
    preload?: boolean
    /** 사진이 글자 뒤의 배경이면 alt를 비운다(장식). 사진만 있는 타일은 alt를 읽는다 */
    decorative?: boolean
}

/**
 * 타일을 꽉 채우는 사진 + 필요하면 스크림. 타일(`BentoTile`)이 `relative overflow-hidden`이라 그 안에 깔린다.
 * 글자는 이 뒤에 `relative`로 올린다.
 */
export function PhotoBackdrop({ slot, sizes, scrim, position, preload, decorative }: Props) {
    const photo = LANDING_PHOTOS[slot]
    return (
        <>
            <Image
                src={photo.src}
                alt={decorative ? '' : photo.alt}
                fill
                sizes={sizes}
                placeholder="blur"
                preload={preload}
                className={cn('object-cover', position)}
            />
            {scrim && <div aria-hidden className={cn('absolute inset-0', scrim)} />}
        </>
    )
}
