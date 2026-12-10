import { BentoTile } from '@/components/landing/bento-tile'
import { PhotoBackdrop } from '@/components/landing/photo-backdrop'
import type { LandingPhotoSlot } from '@/components/landing/landing-photos'

type Props = { slot: LandingPhotoSlot; enter?: 0 | 1 | 2 | 3 | 4; className?: string }

/** 사진 타일 — 글자 없이 사진만. 사진이 내용이라 `alt`를 읽는다 */
export function PhotoTile({ slot, enter, className }: Props) {
    return (
        <BentoTile enter={enter} className={className}>
            <PhotoBackdrop slot={slot} sizes="(min-width: 1024px) 34vw, 50vw" />
        </BentoTile>
    )
}
