import { imageOutputError, imageSourceError, POST_IMAGE_BUCKET, POST_IMAGE_EDGE, POST_IMAGE_QUALITY, postImagePath } from '@/lib/community/post-images'
import { downscaleImage } from '@/lib/image/downscale-image'
import { loadBrowserClient } from '@/lib/supabase/client-lazy'

const UPLOAD_FAILED = '사진을 올리지 못했습니다. 잠시 뒤 다시 시도해 주세요.'

/**
 * 고른 사진을 올릴 수 있는 모양으로 — 브라우저에서 줄인다(긴 변 1280px · webp, 못 만들면 jpeg).
 * 다시 그리며 촬영 위치 같은 꼬리표(EXIF)가 떨어진다. **줄이지 못하면 거절한다**(프로필 사진과 달리 원본을 올리지 않는다).
 */
export async function preparePostImage(file: File): Promise<{ file: File; error?: undefined } | { error: string }> {
    const invalid = imageSourceError(file)
    if (invalid) return { error: invalid }
    const out = await downscaleImage(file, POST_IMAGE_EDGE, { type: 'image/webp', quality: POST_IMAGE_QUALITY })
    const failed = imageOutputError(out, out === file)
    return failed ? { error: failed } : { file: out }
}

/** 줄인 사진들을 내 폴더에 올린다 — 하나라도 실패하면 올린 것을 지우고 이유를 돌려준다 */
export async function uploadPostImages(userId: string, files: File[]): Promise<{ paths: string[]; error?: undefined } | { error: string }> {
    const client = await loadBrowserClient().catch(() => null)
    if (!client) return { error: UPLOAD_FAILED }
    const storage = client.storage.from(POST_IMAGE_BUCKET)
    const paths: string[] = []
    for (const file of files) {
        const path = postImagePath(userId, crypto.randomUUID(), file.type)
        const { error } = await storage.upload(path, file, { contentType: file.type, upsert: false })
        if (error) {
            if (paths.length > 0) await storage.remove(paths)
            return { error: UPLOAD_FAILED }
        }
        paths.push(path)
    }
    return { paths }
}

/** 올렸지만 글에 붙지 못한 사진을 지운다(저장이 거절됐을 때) — 실패해도 조용히 넘어간다(아무도 읽지 못하는 파일이다) */
export async function removePostImages(paths: string[]): Promise<void> {
    if (paths.length === 0) return
    const client = await loadBrowserClient().catch(() => null)
    await client?.storage.from(POST_IMAGE_BUCKET).remove(paths)
}
