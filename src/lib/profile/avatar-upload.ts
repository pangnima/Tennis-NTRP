import type { SupabaseClient } from '@supabase/supabase-js'

import { AVATAR_UPLOAD_FAILED, avatarExtension, avatarFileError } from '@/lib/profile/avatar-limits'
import type { Database } from '@/types/supabase'

type Client = SupabaseClient<Database>

/**
 * 프로필 사진을 스토리지에 올리고 공개 주소를 돌려준다 — 실패하면 null.
 * 크기·MIME은 부르기 전에 `avatarFileError`로 본다(가입은 계정을 만들기 전에 봐야 해서 검사와 저장이 떨어져 있다).
 */
export async function uploadAvatar(supabase: Client, userId: string, file: File): Promise<string | null> {
    const path = `${userId}/avatar.${avatarExtension(file.type)}`
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
    if (error) return null
    return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
}

/**
 * 폼의 사진 칸 → 저장할 `profile_image`(프로필 완성·내 정보 공용). 올린 파일이 먼저고, 없으면 고른 기본 이미지,
 * 손대지 않았으면 `image`가 없다(지금 값을 그대로 둔다). 업로드 실패를 삼키면 깨진 주소가 저장되므로 사람 말로 거절한다.
 */
export async function resolveProfileImage(supabase: Client, userId: string, formData: FormData): Promise<{ image?: string; error?: string }> {
    const avatar = formData.get('avatar') as File | null
    if (avatar && avatar.size > 0) {
        const invalid = avatarFileError(avatar, 'upload')
        if (invalid) return { error: invalid }
        const url = await uploadAvatar(supabase, userId, avatar)
        return url ? { image: url } : { error: AVATAR_UPLOAD_FAILED }
    }
    const defaultAvatar = (formData.get('default_avatar') as string) || null
    return defaultAvatar ? { image: defaultAvatar } : {}
}
