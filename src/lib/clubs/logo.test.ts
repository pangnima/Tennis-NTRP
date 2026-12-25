import { describe, expect, it } from 'vitest'

import { CLUB_LOGO_BUCKET, CLUB_LOGO_MAX_BYTES, clubLogoPath, clubLogoUrl, isClubLogoPath, logoOutputError, logoSourceError } from './logo'

const CLUB = 'e83c7395-6fcf-4803-a2cd-ee13902b7403'
const OTHER = 'f1edf70f-f61d-4153-af59-99576fdec87f'
const FILE = '11111111-1111-4111-8111-111111111111'

describe('클럽 로고(0159)', () => {
    it('고르는 원본은 JPG · PNG · WebP뿐이다(SVG · GIF는 받지 않는다)', () => {
        expect(logoSourceError({ type: 'image/png' })).toBeNull()
        expect(logoSourceError({ type: 'image/jpeg' })).toBeNull()
        expect(logoSourceError({ type: 'image/webp' })).toBeNull()
        expect(logoSourceError({ type: 'image/svg+xml' })).not.toBeNull()
        expect(logoSourceError({ type: 'image/gif' })).not.toBeNull()
    })

    it('줄이지 못한 원본 · 다른 형식 · 너무 큰 파일은 올리지 않는다', () => {
        expect(logoOutputError({ type: 'image/webp', size: 40_000 }, false)).toBeNull()
        expect(logoOutputError({ type: 'image/jpeg', size: 40_000 }, false)).toBeNull()
        expect(logoOutputError({ type: 'image/webp', size: 40_000 }, true)).not.toBeNull()
        expect(logoOutputError({ type: 'image/png', size: 40_000 }, false)).not.toBeNull()
        expect(logoOutputError({ type: 'image/webp', size: CLUB_LOGO_MAX_BYTES + 1 }, false)).not.toBeNull()
    })

    it('경로는 「<클럽 id>/<uuid>.webp|jpg」 — 다른 클럽의 폴더 · 다른 모양은 이 클럽의 로고가 아니다', () => {
        expect(clubLogoPath(CLUB, FILE, 'image/webp')).toBe(`${CLUB}/${FILE}.webp`)
        expect(clubLogoPath(CLUB, FILE, 'image/jpeg')).toBe(`${CLUB}/${FILE}.jpg`)
        expect(isClubLogoPath(`${CLUB}/${FILE}.webp`, CLUB)).toBe(true)
        expect(isClubLogoPath(`${CLUB}/${FILE}.png`, CLUB)).toBe(true)
        expect(isClubLogoPath(`${OTHER}/${FILE}.webp`, CLUB)).toBe(false)
        expect(isClubLogoPath(`${CLUB}/logo.webp`, CLUB)).toBe(false)
        expect(isClubLogoPath(`${CLUB}/${FILE}.svg`, CLUB)).toBe(false)
        expect(isClubLogoPath(`${CLUB}/../${OTHER}/${FILE}.webp`, CLUB)).toBe(false)
    })

    it('공개 주소는 경로에서 만든다 — 로고가 없거나 모양이 틀리면 null', () => {
        expect(clubLogoUrl(`${CLUB}/${FILE}.webp`, 'https://x.supabase.co')).toBe(`https://x.supabase.co/storage/v1/object/public/${CLUB_LOGO_BUCKET}/${CLUB}/${FILE}.webp`)
        expect(clubLogoUrl(`${CLUB}/${FILE}.webp`, 'https://x.supabase.co/')).toBe(`https://x.supabase.co/storage/v1/object/public/${CLUB_LOGO_BUCKET}/${CLUB}/${FILE}.webp`)
        expect(clubLogoUrl(null, 'https://x.supabase.co')).toBeNull()
        expect(clubLogoUrl(undefined, 'https://x.supabase.co')).toBeNull()
        expect(clubLogoUrl('https://evil.example/a.png', 'https://x.supabase.co')).toBeNull()
        expect(clubLogoUrl(`${CLUB}/../secret.webp`, 'https://x.supabase.co')).toBeNull()
    })
})
