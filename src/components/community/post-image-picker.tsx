'use client'

import Image from 'next/image'
import { ImagePlus } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { Field } from '@/components/common/field'
import { fieldMessageClass } from '@/components/common/field-class'
import type { PickedImage } from '@/components/community/use-post-images'
import { TOUCH_Y } from '@/components/common/action-button-class'
import { POST_IMAGE_ACCEPT, POST_IMAGES_MAX } from '@/lib/community/post-images'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = {
    images: PickedImage[]
    error: string | null
    /** 고른 사진을 줄이는 중 */
    busy: boolean
    onAdd: (files: File[]) => void
    onRemove: (key: string) => void
}

const TILE = 'relative size-24 shrink-0 overflow-hidden rounded-md border border-border bg-muted'

/**
 * 글의 「사진」 칸(0142) — 3장까지. 고른 사진은 작은 칸으로 미리 보이고 [삭제]로 뺀다(12-24 — 「빼기」에서). 올리는 것은 글을 저장할 때다.
 * 고른 사진은 기기에서 줄여 올린다(긴 변 1280px) — 촬영 위치 같은 꼬리표는 그때 떨어진다.
 */
export function PostImagePicker({ images, error, busy, onAdd, onRemove }: Props) {
    const full = images.length >= POST_IMAGES_MAX
    return (
        <Field label="사진" optional message={error ? undefined : `${POST_IMAGES_MAX}장까지 · 글을 읽을 수 있는 회원에게만 보입니다`}>
            <ul className="flex flex-wrap items-start gap-2">
                {images.map((image, i) => (
                    <li key={image.key} className="flex flex-col items-center gap-1">
                        <div className={TILE}>
                            {/* 기기 안 미리보기 · 서명 주소라 최적화를 거치지 않는다(`unoptimized`) */}
                            <Image src={image.url} alt={`붙일 사진 ${i + 1}`} fill unoptimized sizes="96px" className="object-cover" />
                        </div>
                        <ActionButton size="xs" variant="ghost" aria-label={`사진 ${i + 1} 삭제`} onClick={() => onRemove(image.key)}>삭제</ActionButton>
                    </li>
                ))}
                {!full && (
                    <li>
                        <label className={cn(TILE, TOUCH_Y, 'flex cursor-pointer flex-col items-center justify-center gap-1 border-dashed text-muted-foreground hover:bg-muted/60 focus-within:ring-2 focus-within:ring-ring')}>
                            <ImagePlus className="size-5" aria-hidden />
                            <span className={TYPO.caption}>{busy ? '줄이는 중...' : '사진 고르기'}</span>
                            <input
                                type="file" accept={POST_IMAGE_ACCEPT} multiple disabled={busy} className="sr-only"
                                onChange={(e) => { onAdd([...(e.target.files ?? [])]); e.target.value = '' }}
                            />
                        </label>
                    </li>
                )}
            </ul>
            {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
        </Field>
    )
}
