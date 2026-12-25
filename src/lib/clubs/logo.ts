/**
 * 클럽 로고(0159, 오너 결정 12-25)의 순수 규칙 — DB `set_club_logo` · 버킷 `club-logos`의 거울.
 *
 * **클럽장만** 올리고 지운다. 브라우저가 정사각으로 잘라 줄인 파일(512px · webp, 못 만들면 jpeg)을
 * **공개 버킷**의 「<클럽 id>/<uuid>.<확장자>」에 올리고, 클럽 행에는 경로만 적는다(`clubs.logo_path`).
 * 로고는 클럽 찾기 · 초대 카드에도 보이는 그림이라 주소를 아는 누구나 읽는다 — 주소는 경로에서 만든다.
 */
export const CLUB_LOGO_BUCKET = 'club-logos'
/** 줄인 뒤의 한 변(px) — 가장 크게 그리는 자리(64px)의 고해상도 화면에도 넉넉하다 */
export const CLUB_LOGO_EDGE = 512
export const CLUB_LOGO_QUALITY = 0.85
/** 버킷의 한계(2MB)와 같다 — 512px로 줄인 그림은 닿지 않는다 */
export const CLUB_LOGO_MAX_BYTES = 2 * 1024 * 1024
/** 고를 수 있는 원본 — SVG는 받지 않는다(스크립트를 담을 수 있다) */
export const CLUB_LOGO_SOURCE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const CLUB_LOGO_ACCEPT = CLUB_LOGO_SOURCE_TYPES.join(',')
export const CLUB_LOGO_HINT = 'JPG · PNG · WebP · 가운데를 정사각으로 잘라 올립니다. 클럽 찾기와 초대 링크에도 보입니다'

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

/** 고른 원본 — 틀리면 이유, 맞으면 null */
export function logoSourceError(file: { type: string }): string | null {
    return (CLUB_LOGO_SOURCE_TYPES as readonly string[]).includes(file.type) ? null : 'JPG · PNG · WebP 그림만 올릴 수 있습니다.'
}

/** 줄인 뒤의 파일 — 줄이지 못했거나(원본 그대로) 아직 크면 거절한다. 원본을 올리지 않는다(촬영 위치가 든 사진일 수 있다) */
export function logoOutputError(file: { type: string; size: number }, unchanged: boolean): string | null {
    if (unchanged || (file.type !== 'image/webp' && file.type !== 'image/jpeg')) return '이 그림은 줄이지 못했습니다. 다른 그림을 골라 주세요.'
    if (file.size > CLUB_LOGO_MAX_BYTES) return '그림이 너무 큽니다. 다른 그림을 골라 주세요.'
    return null
}

/** 올릴 경로 — 「<클럽 id>/<uuid>.webp|jpg」 */
export function clubLogoPath(clubId: string, id: string, type: string): string {
    return `${clubId}/${id}.${type === 'image/webp' ? 'webp' : 'jpg'}`
}

/** 이 클럽 폴더의 로고 경로인가 — DB도 같은 식으로 본다(`invalid_logo_path`) */
export function isClubLogoPath(path: string, clubId: string): boolean {
    return new RegExp(`^${clubId}/${UUID}\\.(webp|jpg|png)$`).test(path)
}

/** 경로 → 공개 주소. 로고가 없으면(또는 모양이 틀리면) null — 그리는 쪽이 이름 첫 글자로 떨어진다 */
export function clubLogoUrl(path: string | null | undefined, supabaseUrl: string): string | null {
    if (!path || !new RegExp(`^${UUID}/${UUID}\\.(webp|jpg|png)$`).test(path)) return null
    return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${CLUB_LOGO_BUCKET}/${path}`
}
