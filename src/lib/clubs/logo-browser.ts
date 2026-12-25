import { CLUB_LOGO_BUCKET, CLUB_LOGO_EDGE, CLUB_LOGO_QUALITY, clubLogoPath, logoOutputError, logoSourceError } from '@/lib/clubs/logo'
import { downscaleImage } from '@/lib/image/downscale-image'
import { loadBrowserClient } from '@/lib/supabase/client-lazy'

const UPLOAD_FAILED = '로고를 올리지 못했습니다. 잠시 뒤 다시 시도해 주세요.'

/**
 * 고른 그림을 로고로 올릴 모양으로(0159) — 브라우저에서 가운데를 정사각으로 잘라 줄인다(512px · webp, 못 만들면 jpeg).
 * 다시 그리며 촬영 위치 같은 꼬리표(EXIF)가 떨어진다. **줄이지 못하면 거절한다**(원본을 공개 버킷에 올리지 않는다).
 */
export async function prepareClubLogo(file: File): Promise<{ file: File; error?: undefined } | { error: string }> {
    const invalid = logoSourceError(file)
    if (invalid) return { error: invalid }
    const out = await downscaleImage(file, CLUB_LOGO_EDGE, { type: 'image/webp', quality: CLUB_LOGO_QUALITY, square: true })
    const failed = logoOutputError(out, out === file)
    return failed ? { error: failed } : { file: out }
}

/** 줄인 그림을 그 클럽의 폴더에 올린다 — 클럽장이 아니면 Storage 정책이 거절한다. 클럽에 붙이는 것은 그다음이다(`setClubLogoAction`) */
export async function uploadClubLogo(clubId: string, file: File): Promise<{ path: string; error?: undefined } | { error: string }> {
    const client = await loadBrowserClient().catch(() => null)
    if (!client) return { error: UPLOAD_FAILED }
    const path = clubLogoPath(clubId, crypto.randomUUID(), file.type)
    const { error } = await client.storage.from(CLUB_LOGO_BUCKET).upload(path, file, { contentType: file.type, upsert: false })
    return error ? { error: UPLOAD_FAILED } : { path }
}

/** 올렸지만 클럽에 붙지 못한 파일을 지운다(저장이 거절됐을 때) — 실패해도 조용히 넘어간다 */
export async function removeClubLogoFile(path: string): Promise<void> {
    const client = await loadBrowserClient().catch(() => null)
    await client?.storage.from(CLUB_LOGO_BUCKET).remove([path])
}
