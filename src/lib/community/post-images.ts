/**
 * 글에 붙이는 사진의 규칙(0142) — 순수. DB `set_post_images`의 거울이다.
 * 브라우저가 줄인 파일(긴 변 1280px · webp/jpeg · 1MB 이하)만 비공개 버킷에 올리고, 글에는 경로만 적는다.
 */
export const POST_IMAGES_MAX = 3
export const POST_IMAGE_EDGE = 1280
export const POST_IMAGE_QUALITY = 0.8
export const POST_IMAGE_MAX_BYTES = 1024 * 1024
export const POST_IMAGE_BUCKET = 'community-images'
/** 서명 주소의 수명(초) — 화면을 다시 그리면 새로 만든다 */
export const POST_IMAGE_URL_TTL = 60 * 60
/** 고를 수 있는 원본 — SVG는 받지 않는다(스크립트를 담을 수 있다) */
export const POST_IMAGE_SOURCE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const POST_IMAGE_ACCEPT = POST_IMAGE_SOURCE_TYPES.join(',')

/** 글에 붙은 사진 한 장 — `url`은 서버가 만든 서명 주소(1시간) */
export type PostImage = { path: string; url: string }

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

/** 고른 원본 — 틀리면 이유, 맞으면 null */
export function imageSourceError(file: { type: string }): string | null {
    return (POST_IMAGE_SOURCE_TYPES as readonly string[]).includes(file.type) ? null : 'JPG · PNG · WebP 사진만 붙일 수 있습니다.'
}

/** 줄인 뒤의 파일 — 줄이지 못했거나(원본 그대로) 아직 크면 거절한다. 원본을 올리지 않는다(촬영 위치가 든 사진일 수 있다) */
export function imageOutputError(file: { type: string; size: number }, unchanged: boolean): string | null {
    if (unchanged || (file.type !== 'image/webp' && file.type !== 'image/jpeg')) return '이 사진은 줄이지 못했습니다. 다른 사진을 골라 주세요.'
    if (file.size > POST_IMAGE_MAX_BYTES) return '사진이 너무 큽니다(줄인 뒤 1MB까지). 다른 사진을 골라 주세요.'
    return null
}

/** 더 고를 수 있는 장수 */
export function imageSlotsLeft(count: number): number {
    return Math.max(POST_IMAGES_MAX - count, 0)
}

/** 올릴 경로 — 「<내 id>/<uuid>.webp|jpg」 */
export function postImagePath(userId: string, id: string, type: string): string {
    return `${userId}/${id}.${type === 'image/webp' ? 'webp' : 'jpg'}`
}

/** 내 폴더의 사진 경로인가 — DB도 같은 식으로 본다(`invalid_image_path`) */
export function isOwnImagePath(path: string, userId: string): boolean {
    return new RegExp(`^${userId}/${UUID}\\.(webp|jpg)$`).test(path)
}

/** 글에 적을 경로 묶음 — 틀리면 이유, 맞으면 null */
export function postImagesError(paths: string[], userId: string): string | null {
    if (paths.length > POST_IMAGES_MAX) return `사진은 ${POST_IMAGES_MAX}장까지 붙일 수 있습니다.`
    if (new Set(paths).size !== paths.length || paths.some((p) => !isOwnImagePath(p, userId))) return '붙일 수 없는 사진이 있습니다.'
    return null
}
