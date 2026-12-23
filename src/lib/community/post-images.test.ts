import { describe, expect, it } from 'vitest'

import { imageOutputError, imageSlotsLeft, imageSourceError, isOwnImagePath, postImagePath, postImagesError, POST_IMAGE_MAX_BYTES } from '@/lib/community/post-images'

const ME = 'ec42bbcd-83e5-4a06-9a4c-457450f31d2b'
const OTHER = '1fce0aa3-6e18-4144-83c9-72a384973169'
const ID = '11111111-1111-4111-8111-111111111111'

describe('고른 사진', () => {
    it('JPG · PNG · WebP만 — SVG · GIF · 글 파일은 거절', () => {
        expect(imageSourceError({ type: 'image/jpeg' })).toBeNull()
        expect(imageSourceError({ type: 'image/png' })).toBeNull()
        expect(imageSourceError({ type: 'image/webp' })).toBeNull()
        for (const type of ['image/svg+xml', 'image/gif', 'text/plain', 'application/pdf', '']) expect(imageSourceError({ type })).not.toBeNull()
    })

    it('줄이지 못한 사진(원본 그대로)은 올리지 않는다', () => {
        expect(imageOutputError({ type: 'image/jpeg', size: 1000 }, true)).not.toBeNull()
        expect(imageOutputError({ type: 'image/png', size: 1000 }, false)).not.toBeNull()
        expect(imageOutputError({ type: 'image/webp', size: 1000 }, false)).toBeNull()
    })

    it('줄인 뒤에도 1MB를 넘으면 거절', () => {
        expect(imageOutputError({ type: 'image/webp', size: POST_IMAGE_MAX_BYTES }, false)).toBeNull()
        expect(imageOutputError({ type: 'image/webp', size: POST_IMAGE_MAX_BYTES + 1 }, false)).not.toBeNull()
    })

    it('3장까지', () => {
        expect([0, 2, 3, 5].map(imageSlotsLeft)).toEqual([3, 1, 0, 0])
    })
})

describe('사진 경로', () => {
    it('내 폴더의 「uuid.webp|jpg」', () => {
        expect(postImagePath(ME, ID, 'image/webp')).toBe(`${ME}/${ID}.webp`)
        expect(postImagePath(ME, ID, 'image/jpeg')).toBe(`${ME}/${ID}.jpg`)
        expect(isOwnImagePath(`${ME}/${ID}.webp`, ME)).toBe(true)
    })

    it('남의 폴더 · 다른 확장자 · 폴더 벗어나기는 거절', () => {
        for (const path of [`${OTHER}/${ID}.webp`, `${ME}/${ID}.svg`, `${ME}/../${OTHER}/${ID}.webp`, `${ME}/a/${ID}.webp`, `${ME}/${ID}.webp?x=1`, `x${ME}/${ID}.webp`]) {
            expect(isOwnImagePath(path, ME)).toBe(false)
        }
    })

    it('묶음 — 4장 · 같은 경로 두 번 · 남의 경로는 거절', () => {
        const p = (n: number) => `${ME}/${ID.replace(/^1/, String(n))}.webp`
        expect(postImagesError([p(1), p(2), p(3)], ME)).toBeNull()
        expect(postImagesError([], ME)).toBeNull()
        expect(postImagesError([p(1), p(2), p(3), p(4)], ME)).not.toBeNull()
        expect(postImagesError([p(1), p(1)], ME)).not.toBeNull()
        expect(postImagesError([`${OTHER}/${ID}.webp`], ME)).not.toBeNull()
    })
})
